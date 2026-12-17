/**
 * API Key Store — ONE source of truth for contributor API keys
 * (CH-08, CH-45; Gate 1 / P5, 2026-12-06).
 *
 * Provider: Gemini ONLY (owner decision, 2026-12-17 — one Gemini
 * key powers every tool; the Mistral and OpenAI/ChatGPT providers
 * were deleted entirely, including their stored keys — see
 * cleanupLegacyProviderKeys below). Every module that reads or
 * writes a contributor key goes through this file — StudioControls
 * hooks, IpRiskDemo and the Dashboard API Key Settings section.
 * No other module touches key storage directly.
 *
 * STORAGE, TWO LAYERS, ONE INTERFACE
 *   1. Interim (live now): browser localStorage, plain text — the
 *      same key this site already used (`itcs_gemini_api_keys`).
 *      The UI labels
 *      this everywhere it appears: "Stored in this browser only —
 *      not encrypted".
 *   2. Server (PENDING Gate 2): encrypted rows in
 *      `contributor_api_keys` (supabase/contributor-api-keys.sql),
 *      behind the `KeyStoreBackend` interface below. The server
 *      implementation plugs in here without changing any caller —
 *      but it cannot be built until the Gate 2 storage decision (A9)
 *      and the encryption-mechanism confirmation (A18) land, so
 *      `SERVER_STORE_AVAILABLE` is false and `serverBackend` is null
 *      until then. Nothing in this file pretends otherwise.
 *
 * SAFETY RULES (T-SEC-4, T-SEC-8)
 *   - No cached copy: `readKeyPool` / `getActiveKey` re-read storage
 *     on EVERY call, so a removed key is never used again by a stale
 *     in-memory pool. (The only in-memory keys are the "don't store
 *     my key" session keys — see below — and removing one deletes it
 *     from that map in the same action.)
 *   - No logging: this file never logs, and never passes a key value
 *     to any other logger. Only `key_last4` ever leaves this module
 *     for display.
 *   - Removal is immediate: `removeKey` deletes the stored entry in
 *     the same action — no soft-delete, no grace period, no retained
 *     copy. In-flight calls may finish; no NEW call may start with
 *     the removed key, because every call re-reads storage first.
 */

export type ApiProvider = "gemini";

export const PROVIDER_LABELS: Record<ApiProvider, string> = {
  gemini: "Gemini",
};

export const PROVIDER_IDS: ApiProvider[] = ["gemini"];

/** Storage keys — the same values the site already used, now owned here. */
export const GEMINI_POOL_STORAGE = "itcs_gemini_api_keys";
export const GEMINI_LEGACY_STORAGE = "itcs_gemini_api_key";
/**
 * Deleted providers' storage (owner, 2026-12-17: "যত জায়গাতে আর যা
 * কিছু আছে সবকিছু মুছে দেও" — delete everything, everywhere). These
 * entries are removed from the browser by cleanupLegacyProviderKeys;
 * the constants exist only so the cleanup can name them.
 */
const LEGACY_MISTRAL_STORAGE = "itcs_mistral_api_keys";
const LEGACY_OPENAI_STORAGE = "itcs_openai_api_key";
const LEGACY_PROVIDER_STORAGE = "itcs_active_provider";
/** Per-provider status (no key values — status + last test only). */
export const KEY_STATUS_STORAGE = "itcs_api_key_status";
/** Migration-prompt state (pending / dismissed). */
export const KEY_MIGRATION_STORAGE = "itcs_api_key_migration";

export type KeyEntry = { id: string; key: string };
export type KeyPool = { keys: KeyEntry[]; activeId: string | null };

export type KeyStatusValue = "untested" | "connected" | "failed";
export type KeyStatus = {
  status: KeyStatusValue;
  /** ISO timestamp of the last Test Connection, or null. */
  lastTestedAt: string | null;
  /** Provider's real error from the last failed test (key stripped). */
  lastError: string | null;
  /** "Don't store my key" — session-only, never written to storage. */
  dontStore: boolean;
};

export const EMPTY_KEY_STATUS: KeyStatus = {
  status: "untested",
  lastTestedAt: null,
  lastError: null,
  dontStore: false,
};

/** Minimal storage surface, so tests can pass a memory store. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** In-memory storage for tests (and for "don't store" session keys). */
export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

/** Browser localStorage when available, null on the server / when blocked. */
export function browserStorage(): KeyValueStorage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function resolveStorage(storage?: KeyValueStorage | null): KeyValueStorage | null {
  return storage ?? browserStorage();
}

function poolStorageKey(provider: ApiProvider): string {
  void provider; // Gemini is the only provider (owner, 2026-12-17).
  return GEMINI_POOL_STORAGE;
}

let legacyCleanupDone = false;

/**
 * One-time cleanup of the deleted providers (owner, 2026-12-17):
 * removes the Mistral and OpenAI/ChatGPT key entries, the old
 * provider-selector entry, and their per-provider status records
 * from this browser, so old keys are actually gone — not merely
 * hidden. Runs on the first key-store read of the page load; the
 * Gemini pool and status are never touched. Idempotent and safe to
 * run again (later runs find nothing to remove).
 */
export function cleanupLegacyProviderKeys(storage?: KeyValueStorage | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(LEGACY_MISTRAL_STORAGE);
    store.removeItem(LEGACY_OPENAI_STORAGE);
    store.removeItem(LEGACY_PROVIDER_STORAGE);
    const raw = store.getItem(KEY_STATUS_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if ("mistral" in parsed || "openai" in parsed) {
        delete parsed.mistral;
        delete parsed.openai;
        store.setItem(KEY_STATUS_STORAGE, JSON.stringify(parsed));
      }
    }
  } catch {
    // Cleanup is best-effort: a storage failure must never block the
    // Gemini key itself. The entries stay unread either way.
  }
}

function ensureLegacyCleanup(storage?: KeyValueStorage | null): void {
  if (legacyCleanupDone) return;
  legacyCleanupDone = true;
  cleanupLegacyProviderKeys(storage);
}

function newKeyId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Session-only keys for the "don't store my key" preference
 * (CH-45, Option C as a mode inside Option B): kept in module memory
 * for this page session only, never written to localStorage. Removing
 * one deletes it from this map in the same action; a page reload
 * forgets it entirely.
 */
const sessionOnlyPools = new Map<ApiProvider, KeyPool>();

function validPool(list: unknown): KeyEntry[] {
  if (!Array.isArray(list)) return [];
  return (list as unknown[]).filter(
    (k): k is KeyEntry =>
      !!k && typeof (k as KeyEntry).key === "string" && (k as KeyEntry).key.trim() !== "" && typeof (k as KeyEntry).id === "string",
  );
}

/**
 * Reads the Gemini key pool. Re-reads storage on EVERY call — no
 * cached copy (T-SEC-8). A legacy single Gemini key
 * (`itcs_gemini_api_key`) is migrated into
 * the pool once, on read, and the legacy entry is deleted.
 */
export function readKeyPool(provider: ApiProvider, storage?: KeyValueStorage | null): KeyPool {
  ensureLegacyCleanup(storage);
  const status = getKeyStatus(provider, storage);
  if (status.dontStore) {
    const mem = sessionOnlyPools.get(provider);
    return mem ? { keys: [...mem.keys], activeId: mem.activeId } : { keys: [], activeId: null };
  }
  const store = resolveStorage(storage);
  if (!store) return { keys: [], activeId: null };
  try {
    const raw = store.getItem(poolStorageKey(provider));
    if (raw) {
      const parsed = JSON.parse(raw) as { keys?: KeyEntry[]; activeId?: string | null };
      const list = validPool(parsed.keys);
      if (list.length > 0) {
        return {
          keys: list,
          activeId: parsed.activeId && list.some((k) => k.id === parsed.activeId) ? parsed.activeId : list[0]!.id,
        };
      }
    }
    if (provider === "gemini") {
      const old = store.getItem(GEMINI_LEGACY_STORAGE);
      if (old && old.trim()) {
        const migrated: KeyPool = { keys: [{ id: newKeyId(), key: old.trim() }], activeId: null };
        migrated.activeId = migrated.keys[0]!.id;
        persistPool(provider, migrated, store);
        store.removeItem(GEMINI_LEGACY_STORAGE);
        return migrated;
      }
    }
  } catch {
    // Corrupt storage — no keys.
  }
  return { keys: [], activeId: null };
}

/** The Active key for a provider, re-read from storage — or null. */
export function getActiveKey(provider: ApiProvider, storage?: KeyValueStorage | null): string | null {
  const pool = readKeyPool(provider, storage);
  return pool.keys.find((k) => k.id === pool.activeId)?.key ?? pool.keys[0]?.key ?? null;
}

function persistPool(provider: ApiProvider, pool: KeyPool, store: KeyValueStorage): void {
  store.setItem(poolStorageKey(provider), JSON.stringify({ keys: pool.keys, activeId: pool.activeId }));
}

/** Minimal per-provider key-shape check (format, not validity — only a Test Connection proves a key works). */
export function keyShapeError(provider: ApiProvider, key: string): string | null {
  const k = key.trim();
  void provider; // Gemini is the only provider (owner, 2026-12-17).
  if (!k) {
    return "Paste a Gemini API key first — get one free from Google AI Studio.";
  }
  if (!k.startsWith("AIza") && !k.startsWith("AQ.")) {
    return "That does not look like a Gemini API key — Gemini keys start with \"AIza\" or \"AQ.\".";
  }
  if (k.length < 10) return "That key looks too short — check you pasted the whole key.";
  return null;
}

export type SaveKeyResult = { ok: true; id: string } | { ok: false; error: string };

/**
 * Saves one key. A duplicate is refused; a "don't store" provider
 * keeps it in session memory only. The caller runs Test Connection
 * after saving (CH-45: paste → auto Test Connection) — a saved key
 * is "untested" until a test succeeds.
 */
export function saveKey(provider: ApiProvider, rawKey: string, storage?: KeyValueStorage | null): SaveKeyResult {
  const shapeError = keyShapeError(provider, rawKey);
  if (shapeError) return { ok: false, error: shapeError };
  const key = rawKey.trim();
  const pool = readKeyPool(provider, storage);
  if (pool.keys.some((k) => k.key === key)) return { ok: false, error: "That key is already saved." };
  const entry: KeyEntry = { id: newKeyId(), key };
  const next: KeyPool = {
    keys: [...pool.keys, entry],
    activeId: pool.activeId ?? entry.id,
  };
  const status = getKeyStatus(provider, storage);
  if (status.dontStore) {
    sessionOnlyPools.set(provider, next);
  } else {
    const store = resolveStorage(storage);
    if (store) persistPool(provider, next, store);
    else sessionOnlyPools.set(provider, next);
  }
  setKeyStatus(provider, { ...status, status: "untested", lastError: null }, storage);
  return { ok: true, id: entry.id };
}

/**
 * Removes a key — the stored entry AND any session copy, in the same
 * action (CH-45: no soft-delete, no grace period, no retained copy).
 * The status resets to untested so a removed key is never shown as
 * Connected. With no `id` the whole pool is removed.
 */
export function removeKey(provider: ApiProvider, id?: string | null, storage?: KeyValueStorage | null): void {
  const pool = readKeyPool(provider, storage);
  const nextKeys = id ? pool.keys.filter((k) => k.id !== id) : [];
  const next: KeyPool = { keys: nextKeys, activeId: nextKeys[0]?.id ?? null };
  sessionOnlyPools.set(provider, next);
  const store = resolveStorage(storage);
  if (store) {
    if (nextKeys.length === 0) {
      store.removeItem(poolStorageKey(provider));
      if (provider === "gemini") store.removeItem(GEMINI_LEGACY_STORAGE);
    } else {
      persistPool(provider, next, store);
    }
  }
  const status = getKeyStatus(provider, storage);
  setKeyStatus(provider, { ...status, status: "untested", lastTestedAt: null, lastError: null }, storage);
}

/** Makes one saved key the Active key for its provider. */
export function setActiveKey(provider: ApiProvider, id: string, storage?: KeyValueStorage | null): void {
  const pool = readKeyPool(provider, storage);
  if (!pool.keys.some((k) => k.id === id)) return;
  const next: KeyPool = { keys: pool.keys, activeId: id };
  const status = getKeyStatus(provider, storage);
  if (status.dontStore) {
    sessionOnlyPools.set(provider, next);
    return;
  }
  const store = resolveStorage(storage);
  if (store) persistPool(provider, next, store);
}

/** Last 4 characters of a key, for masked display — never a full key. */
export function keyLast4(key: string): string {
  const k = key.trim();
  return k.length >= 4 ? k.slice(-4) : "••••";
}

/** Masked display: "…••••" + last 4. Renders only key_last4, never a full key. */
export function maskKeyLast4(key: string): string {
  return `…••••${keyLast4(key)}`;
}

/** Reads a provider's test status (stored separately from any key value). */
export function getKeyStatus(provider: ApiProvider, storage?: KeyValueStorage | null): KeyStatus {
  ensureLegacyCleanup(storage);
  const store = resolveStorage(storage);
  if (!store) return { ...EMPTY_KEY_STATUS };
  try {
    const raw = store.getItem(KEY_STATUS_STORAGE);
    if (!raw) return { ...EMPTY_KEY_STATUS };
    const parsed = JSON.parse(raw) as Partial<Record<ApiProvider, Partial<KeyStatus>>>;
    const s = parsed[provider];
    if (!s) return { ...EMPTY_KEY_STATUS };
    return {
      status: s.status === "connected" || s.status === "failed" ? s.status : "untested",
      lastTestedAt: typeof s.lastTestedAt === "string" ? s.lastTestedAt : null,
      lastError: typeof s.lastError === "string" ? s.lastError : null,
      dontStore: s.dontStore === true,
    };
  } catch {
    return { ...EMPTY_KEY_STATUS };
  }
}

export function setKeyStatus(provider: ApiProvider, status: KeyStatus, storage?: KeyValueStorage | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const raw = store.getItem(KEY_STATUS_STORAGE);
    const parsed = (raw ? JSON.parse(raw) : {}) as Record<string, KeyStatus>;
    parsed[provider] = status;
    store.setItem(KEY_STATUS_STORAGE, JSON.stringify(parsed));
  } catch {
    // Status is advisory — a failed write never blocks the key itself.
  }
}

/** "Don't store my key" preference (CH-45): session-only for this provider. */
export function setDontStore(provider: ApiProvider, dontStore: boolean, storage?: KeyValueStorage | null): void {
  const status = getKeyStatus(provider, storage);
  // Switching the preference moves the live pool: turning it on
  // lifts stored keys into session memory; turning it off writes the
  // session pool back to storage. Either way the keys themselves are
  // never duplicated — the pool lives in exactly one place.
  const pool = readKeyPool(provider, storage);
  if (dontStore) {
    sessionOnlyPools.set(provider, pool);
    const store = resolveStorage(storage);
    if (store) store.removeItem(poolStorageKey(provider));
  } else {
    const store = resolveStorage(storage);
    if (store && pool.keys.length > 0) persistPool(provider, pool, store);
  }
  setKeyStatus(provider, { ...status, dontStore }, storage);
}

/**
 * Migration prompt (CH-45): shown when the contributor has keys in
 * browser storage and encrypted server storage is not yet available.
 * "pending" = show the prompt; "dismissed" = the contributor closed
 * it (it returns if a new provider key is added locally). The real
 * migration — test → encrypt-store → delete localStorage copy — runs
 * only after Gate 2 (A9/A18); until then the prompt says so honestly.
 */
export function getMigrationPromptState(storage?: KeyValueStorage | null): "none" | "pending" | "dismissed" {
  if (SERVER_STORE_AVAILABLE) return "none";
  const store = resolveStorage(storage);
  if (!store) return "none";
  const hasLocalKey = PROVIDER_IDS.some((p) => readKeyPool(p, store).keys.length > 0);
  if (!hasLocalKey) return "none";
  try {
    return store.getItem(KEY_MIGRATION_STORAGE) === "dismissed" ? "dismissed" : "pending";
  } catch {
    return "pending";
  }
}

export function dismissMigrationPrompt(storage?: KeyValueStorage | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(KEY_MIGRATION_STORAGE, "dismissed");
  } catch {
    // Advisory only.
  }
}

/* ------------------------------------------------------------------ */
/* Server-side implementation — PENDING Gate 2 (A9 + A18).            */
/* ------------------------------------------------------------------ */

/**
 * The server-side backend behind the same interface: encrypted rows
 * in `contributor_api_keys`, read through the provider proxy. The
 * interface is fixed here so the server plugs in later without
 * changing any caller. It is NOT implemented yet: the storage
 * decision (A9) and the encryption mechanism (A18 — Vault-held
 * master key vs env passphrase) are Gate 2 decisions. Until they
 * land, `SERVER_STORE_AVAILABLE` stays false and every caller uses
 * the labelled localStorage interim above.
 */
export interface KeyStoreBackend {
  readPool(provider: ApiProvider): Promise<KeyPool>;
  saveKey(provider: ApiProvider, key: string): Promise<{ ok: boolean; error?: string }>;
  removeKey(provider: ApiProvider, id?: string | null): Promise<void>;
  setActiveKey(provider: ApiProvider, id: string): Promise<void>;
  getStatus(provider: ApiProvider): Promise<KeyStatus>;
}

/** False until Gate 2 decides A9 + A18 and the server store is built. */
export const SERVER_STORE_AVAILABLE = false;

/** Null until the Gate 2 server implementation exists. */
export const serverBackend: KeyStoreBackend | null = null;
