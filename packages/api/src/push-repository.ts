import { supabase } from "@nox/db";
import { pushPrefs, type PushPrefs } from "@nox/types";

const isMissing = (error: { code?: string } | null) =>
  ["42P01", "PGRST205", "PGRST202", "PGRST204", "42703"].includes(error?.code ?? "");

async function userId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");
  return session.user.id;
}

/** Server reminders (migration 0019): this account's devices and which reminders it wants. */
export const PushRepository = {
  /** Add or refresh this device (its push address and time zone, and what it wants: task reminders,
   *  the summaries — both unless said otherwise; migration 0028). */
  async register(device: { kind: "expo" | "web"; token: string; keys?: { p256dh: string; auth: string } | null; tz: string; tasks?: boolean; summaries?: boolean }): Promise<void> {
    // An RPC, not an upsert: it also takes the phone back from an account that never signed out here (0028).
    const { error } = await supabase.rpc("register_push_device", {
      p_kind: device.kind,
      p_token: device.token.slice(0, 1000),
      p_keys: device.keys ?? null,
      p_tz: device.tz.slice(0, 64),
      p_tasks: device.tasks ?? true,
      p_summaries: device.summaries ?? true,
    });
    if (error) throw error;
  },

  /** Forget this device (switched off here, or signing out). */
  async unregister(token: string): Promise<void> {
    const { error } = await supabase.from("push_devices").delete().eq("token", token);
    if (error && !isMissing(error)) throw error;
  },

  /** Null on a database without migration 0019. */
  async prefs(): Promise<PushPrefs | null> {
    const { data, error } = await supabase.from("users").select("push_prefs").eq("id", await userId()).maybeSingle();
    if (isMissing(error) || error || !data) return null;
    return pushPrefs.parse((data as { push_prefs?: unknown }).push_prefs ?? {});
  },

  async setPrefs(prefs: PushPrefs): Promise<void> {
    const { error } = await supabase.from("users").update({ push_prefs: pushPrefs.parse(prefs) }).eq("id", await userId());
    if (error) throw error;
  },
};
