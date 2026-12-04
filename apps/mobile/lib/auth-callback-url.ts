/**
 * Parses an auth redirect URL into the one thing the app should do with it.
 *
 * Nox uses PKCE everywhere: a link carries `?code=…`, exchanged for a session only on the device
 * that started the flow (a password reset comes back the same way and supabase-js flags it).
 * Tokens in a link (`#access_token=…`, the old implicit flow) are deliberately ignored.
 *
 * Errors arrive in the fragment (`#error=…&error_code=…`) regardless. Handling only one shape means
 * the other is silently ignored: the app sits on whatever screen it was on, with no error and no
 * session, which is indistinguishable from the link doing nothing.
 *
 * Scheme-agnostic on purpose — the same URL arrives as `nox://…` (desktop/native), `exp://…/--/…`
 * (Expo Go) or `http://localhost:8081/…` (browser), and `new URL()` treats those inconsistently. We
 * slice the query and fragment off by hand instead.
 */
export type AuthCallback =
  | { kind: "code"; code: string }
  | { kind: "error"; errorCode: string }
  /** Nothing actionable. `keys` is the parameter NAMES only — never values, which are secrets. */
  | { kind: "none"; keys: string[] };

export function parseAuthCallbackUrl(url: string): AuthCallback {
  const hashAt = url.indexOf("#");
  const fragment = hashAt === -1 ? "" : url.slice(hashAt + 1);
  const beforeHash = hashAt === -1 ? url : url.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  const query = queryAt === -1 ? "" : beforeHash.slice(queryAt + 1);

  const params = new URLSearchParams();
  for (const source of [query, fragment]) {
    for (const [key, value] of new URLSearchParams(source)) {
      if (!params.has(key)) params.set(key, value);
    }
  }

  const error = params.get("error");
  const errorCode = params.get("error_code");
  if (error || errorCode) return { kind: "error", errorCode: errorCode ?? "unknown" };

  const code = params.get("code");
  if (code) return { kind: "code", code };

  // Session tokens in a link are never used, only the one-time code above. Every real Nox link
  // (sign-up, password reset, Google / Apple) carries a code that works only on the device that
  // asked for it; tokens in a link could be anyone's, and signing in with them would put this
  // device into someone else's account without a word.
  return { kind: "none", keys: [...params.keys()] };
}

/**
 * Whether a URL is even claiming to be an auth callback. Cold start hands us the app's plain launch
 * URL (`exp://host:8081`, no params), which is not an auth link and must not be reported as a
 * malformed one — a warning that fires on every launch is noise that hides the real one.
 */
export function looksLikeAuthCallback(url: string): boolean {
  return url.includes("auth-callback");
}
