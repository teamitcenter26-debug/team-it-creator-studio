import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Admin audit logging (Phase 6).
 *
 * Every financial admin action (withdrawal approve / reject / mark-paid,
 * config change, referral suspend / unsuspend, commission reversal
 * note) writes one row to public.audit_logs with the owner as actor.
 * Returns true when the row was written. Returns false (never throws)
 * when the table does not exist yet (supabase-referrals.sql not run)
 * or the insert is rejected — the caller reports that honestly instead
 * of pretending the action was logged.
 */
export async function logAdminAction(
  supabase: SupabaseClient,
  actor: { id: string; email: string },
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown>,
): Promise<boolean> {
  try {
    const { error } = await supabase.from("audit_logs").insert({
      actor_id: actor.id,
      actor_email: actor.email,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
    });
    return !error;
  } catch {
    return false;
  }
}
