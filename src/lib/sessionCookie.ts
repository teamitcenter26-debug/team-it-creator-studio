/**
 * Session cookie for the Edge middleware (M1, 2026-12-07).
 *
 * The browser Supabase client keeps its session in localStorage,
 * which Edge middleware cannot see — middleware only sees cookies.
 * So the app mirrors the current access token into a plain
 * `ti_session` cookie (Path=/, SameSite=Lax, 1-hour lifetime, the
 * token's own lifetime) and middleware.ts validates that token
 * against Supabase Auth on every protected request.
 *
 * This cookie grants NOTHING by itself: it is only a transport for
 * the token. Middleware validates the token server-side (Auth API)
 * and reads the profile plan through PostgREST with the caller's
 * own JWT (RLS applies), so forging the cookie value buys nothing
 * — an invalid token is redirected to /login, and a Free plan is
 * redirected to /pricing. The exposure is the same as localStorage
 * (readable by JavaScript on this origin); the token is never
 * HttpOnly because the browser has to write it.
 *
 * Keep SESSION_COOKIE_NAME in sync with src/middleware.ts (it inlines
 * the same value so the Edge bundle stays dependency-free).
 */

export const SESSION_COOKIE_NAME = "ti_session";

/** Mirror the current Supabase access token into the ti_session cookie. */
export function writeSessionCookie(accessToken: string): void {
  if (typeof document === "undefined" || !accessToken) return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(accessToken)}; Path=/; Max-Age=3600; SameSite=Lax${secure}`;
}

/** Remove the ti_session cookie (sign-out). */
export function clearSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}
