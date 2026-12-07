import { env, supabase } from "@nox/db";
import { createClient } from "@supabase/supabase-js";
import {
  credentials,
  signInInput,
  type SignInInput,
  magicLinkInput,
  oauthProvider,
  signUpInput,
  type MagicLinkInput,
  type OAuthProvider,
  type SignUpInput,
} from "@nox/types";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

/**
 * supabase-js collapses every non-2xx Edge Function response into the same opaque
 * "non-2xx status code" message and hides the real body on `error.context`. Dig it out so the UI
 * can say what actually went wrong, falling back to the generic message if the shape is unfamiliar.
 */
/** Whether an account signs in with a password (as opposed to Google or Apple only). */
export function hasPassword(user: { app_metadata?: { providers?: unknown } } | null | undefined): boolean {
  const providers = user?.app_metadata?.providers;
  return Array.isArray(providers) && providers.includes("email");
}

async function functionErrorMessage(error: unknown): Promise<string> {
  const fallback = error instanceof Error ? error.message : "Could not delete your account.";
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response)) return fallback;
  try {
    const body = (await context.clone().json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : fallback;
  } catch {
    return fallback;
  }
}

/**
 * The only module that touches Supabase Auth. Inputs are validated with Zod before hitting the
 * network; errors are surfaced (never swallowed) for the UI to handle.
 */
/** The Terms and Privacy Policy version people agree to at sign-up (the pages' "Last updated" date). */
export const TERMS_VERSION = "2026-11-29";

let beforeSignOut: (() => Promise<void>) | null = null;

export const AuthRepository = {
  /** Sign in with an existing password, whatever its length (the 8+ rule is for new passwords). */
  async signInWithPassword(input: SignInInput): Promise<Session | null> {
    const creds = signInInput.parse(input);
    const { data, error } = await supabase.auth.signInWithPassword(creds);
    if (error) throw error;
    return data.session;
  },

  async signUp(input: SignUpInput, redirectTo?: string): Promise<Session | null> {
    const { email, password, name } = signUpInput.parse(input);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // `display_name` is the key the handle_new_user trigger copies into public.users (0001), and the
        // one useIdentity reads first. This used to send `name`, which the trigger ignored.
        // The record of consent (DPDP): when they agreed (the box is required to get here), to which
        // version of the Terms and Privacy Policy, and that they confirmed being 18 or older.
        data: { ...(name ? { display_name: name } : {}), terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION, age_confirmed: "18+" },
        // Where the "Confirm email" link returns to — the app exchanges the PKCE code there.
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
      },
    });
    if (error) throw error;
    return data.session;
  },

  /**
   * Begin a social sign-in. Returns the provider's consent URL when `skipRedirect` is set, which is
   * what native and the desktop shell need — they hand that URL to an in-app browser tab / the
   * system browser rather than navigating the app itself. In a plain browser tab `skipRedirect` is
   * false and supabase-js navigates the page, so this never returns.
   *
   * PKCE throughout: the verifier stays on this device and only the `code` travels back through
   * `redirectTo`, which `useAuthDeepLink` (native/desktop) or `detectSessionInUrl` (web) exchanges.
   */
  async signInWithOAuth(
    provider: OAuthProvider,
    redirectTo: string,
    skipRedirect = false,
  ): Promise<string | null> {
    const validated = oauthProvider.parse(provider);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: validated,
      options: { redirectTo, skipBrowserRedirect: skipRedirect },
    });
    if (error) throw error;
    return data?.url ?? null;
  },

  async sendMagicLink(input: MagicLinkInput): Promise<void> {
    const { email } = magicLinkInput.parse(input);
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) throw error;
  },

  /**
   * Send a password-reset email. `redirectTo` is where the reset link returns to; the app exchanges
   * the PKCE code there, which yields a recovery session and lets the user set a new password.
   */
  async sendPasswordReset(input: MagicLinkInput, redirectTo?: string): Promise<void> {
    const { email } = magicLinkInput.parse(input);
    const { error } = await supabase.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
    if (error) throw error;
  },

  /**
   * Exchange a PKCE `code` (from a confirmation / reset / OAuth redirect) for a session. The matching
   * code verifier was stored by supabase-js on this device when the flow was initiated, so this
   * completes on the same device it started on.
   */
  async exchangeCodeForSession(code: string): Promise<Session | null> {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.session;
  },

  /**
   * Change the signed-in user's password. An account that already has a password must give the
   * current one, checked by signing in with it, so someone holding an open session can't lock the
   * owner out. An account without one (Google / Apple only) may need a code from email: with
   * Supabase's "Secure password change" on, the server refuses until `nonce` (from
   * sendReauthCode) is given, and the error says `reauthentication_needed`.
   */
  async updatePassword(newPassword: string, opts: { current?: string; nonce?: string } = {}): Promise<void> {
    const password = credentials.shape.password.parse(newPassword);
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw new Error("Not authenticated");
    if (hasPassword(user) && user.email) {
      if (!opts.current) throw new Error("Enter your current password.");
      // Checked on a throwaway client, so this device's own session isn't replaced in the process.
      const check = createClient(env.supabaseUrl, env.supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data: proof, error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: opts.current });
      if (wrong || proof.user?.id !== user.id) throw new Error("Your current password isn't right.");
      void check.auth.signOut({ scope: "local" });
    }
    const { error } = await supabase.auth.updateUser(opts.nonce ? { password, nonce: opts.nonce } : { password });
    if (error) throw error;
  },

  /** Email a one-time code that proves it's really the person (for a password change). */
  async sendReauthCode(): Promise<void> {
    const { error } = await supabase.auth.reauthenticate();
    if (error) throw error;
  },

  /** Change the signed-in user's email — Supabase sends a confirmation link to the new address. */
  async updateEmail(newEmail: string): Promise<void> {
    const email = credentials.shape.email.parse(newEmail);
    const { error } = await supabase.auth.updateUser({ email });
    if (error) throw error;
  },

  /**
   * Update the signed-in user's profile metadata: the display name (shown in greetings and the
   * avatar) and when onboarding was finished, which keeps it from showing again on other devices.
   */
  async updateProfile(data: { display_name?: string; onboarded_at?: string }): Promise<void> {
    const clean: Record<string, string> = {};
    if (data.display_name !== undefined) clean.display_name = data.display_name.trim().slice(0, 80);
    if (data.onboarded_at !== undefined) clean.onboarded_at = data.onboarded_at;
    const { error } = await supabase.auth.updateUser({ data: clean });
    if (error) throw error;
  },

  /** Work that must run while still signed in, on every sign-out (the app forgets this device's
   *  push address, so the next person here gets none of this account's reminders). */
  setBeforeSignOut(fn: (() => Promise<void>) | null): void {
    beforeSignOut = fn;
  },

  /**
   * Sign out. Revoking the session on the server needs the network; if that fails (offline, a
   * flaky connection) we still end the session on this device, so "Sign out" always signs you out
   * here instead of leaving you in the app with an error.
   */
  async signOut(): Promise<void> {
    await beforeSignOut?.().catch(() => {});
    const { error } = await supabase.auth.signOut();
    if (!error) return;
    const local = await supabase.auth.signOut({ scope: "local" });
    if (local.error) throw local.error;
  },

  /**
   * Permanently delete the signed-in account and everything it owns. Deleting a user needs the
   * service_role key, which never ships in the client, so the work happens in the `delete-account`
   * Edge Function; invoke() attaches this session's access token, and the function deletes only
   * the account that token belongs to.
   *
   * The local sign-out is `scope: "local"` on purpose: the JWT is already dead server-side by the
   * time this returns, so a normal sign-out's network call would fail and leave the user sitting
   * in an authed shell for an account that no longer exists. Local scope still emits SIGNED_OUT,
   * which clears the query cache and the persisted snapshot.
   */
  async deleteAccount(password?: string): Promise<void> {
    const { error } = await supabase.functions.invoke("delete-account", { method: "POST", body: password ? { password } : {} });
    if (error) throw new Error(await functionErrorMessage(error));
    await supabase.auth.signOut({ scope: "local" });
  },

  async getSession(): Promise<Session | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  /** Subscribe to auth changes (event + session); returns an unsubscribe function. */
  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return () => data.subscription.unsubscribe();
  },
};
