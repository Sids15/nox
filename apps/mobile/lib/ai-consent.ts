import { supabase } from "@nox/db";
import { useSessionStore } from "@nox/features";
import { Alert } from "./alert";

/** Granted in this session (so the account update doesn't need to round-trip before the next call). */
let granted = false;

/**
 * Before Nox AI sends anything to the AI provider for the first time, ask — clearly saying what goes
 * where (App Store 5.1.2(i); DPDP: specific, informed consent). The answer is kept on the account, so
 * it's asked once per account, not per device. Switching Nox AI off in Settings withdraws it.
 */
export async function ensureAiConsent(): Promise<boolean> {
  if (granted) return true;
  const session = useSessionStore.getState().session;
  if (session?.user.user_metadata?.ai_consent_free_tier_at) {
    granted = true;
    return true;
  }
  const ok = await new Promise<boolean>((resolve) => {
    Alert.alert(
      "Use Nox AI?",
      "To answer, Nox sends only what this feature needs — for example the note you're working on, or your tasks' titles, times and priorities — to Google's Gemini AI. Your account details are never sent.\n\nDuring the beta, Nox uses Gemini's free service: Google may use what's sent to improve its products, and people at Google may read it. Don't use AI on anything private or sensitive.\n\nYou can switch Nox AI off any time in Settings.",
      [
        { text: "Not now", style: "cancel", onPress: () => resolve(false) },
        { text: "Allow", onPress: () => resolve(true) },
      ],
    );
  });
  if (!ok) return false;
  granted = true;
  // Recorded on the account (best-effort: the choice already counts for this session).
  void supabase.auth.updateUser({ data: { ai_consent_free_tier_at: new Date().toISOString() } }).catch(() => {});
  return true;
}

/** Forget the consent (Nox AI switched off): the next use asks again. */
export function resetAiConsent(): void {
  granted = false;
  void supabase.auth.updateUser({ data: { ai_consent_at: null, ai_consent_free_tier_at: null } }).catch(() => {});
}
