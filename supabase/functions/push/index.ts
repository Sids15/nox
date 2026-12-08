// Nox — server reminders (push). Run every hour by a schedule (see supabase/push_schedule.sql.example),
// and every minute with {"tasks": true} for task reminders (migration 0028), which go to every device
// that wants them, named, at their time.
//
// For each person with a registered device, works out their local hour (plan.ts). Only when one of
// their reminders is due this hour does it count their open tasks / overdue tasks / near deadlines,
// record the send in push_log (so a re-run never sends twice), and push to their devices:
//   • phones: Expo's push service (ExponentPushToken[…])
//   • browsers: Web Push with this project's VAPID keys
// Payloads hold counts and a path to open — never titles or names. Dead devices are removed.
//
// Secrets:  PUSH_CRON_SECRET (required; the schedule sends it), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
//           VAPID_SUBJECT (e.g. mailto:you@example.com), EXPO_ACCESS_TOKEN (optional).
// Deploy:   supabase functions deploy push --no-verify-jwt     (it checks PUSH_CRON_SECRET itself)

import { createClient } from "npm:@supabase/supabase-js@2.110.0";
import { same } from "../_shared/same.ts";
import webpush from "npm:web-push@3.6.7";
import { dueKinds, localClock, messages, readPrefs, taskMessage, type Message } from "./plan.ts";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });


const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

interface Device {
  id: string;
  user_id: string;
  kind: "expo" | "web";
  token: string;
  keys: { p256dh?: string; auth?: string } | null;
  tz: string;
}

Deno.serve(async (req: Request): Promise<Response> => {
  const secret = Deno.env.get("PUSH_CRON_SECRET") ?? "";
  if (!secret || !same(req.headers.get("x-push-secret") ?? "", secret)) return json(401, { error: "Unauthorized" });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json(500, { error: "Not configured" });
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");
  let webReady = !!(vapidPublic && vapidPrivate);
  // A bad VAPID setting turns off browser pushes only; phones still get theirs.
  if (webReady) {
    try {
      webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:noreply@example.com", vapidPublic!, vapidPrivate!);
    } catch {
      console.error("VAPID settings are invalid (VAPID_SUBJECT must start with mailto: or https:); skipping browser pushes");
      webReady = false;
    }
  }

  const body = (await req.json().catch(() => null)) as { tasks?: unknown } | null;
  if (body?.tasks === true) return sendTaskReminders(db, webReady);

  // Oldest first, so each person's list ends with the device they registered (or refreshed) last.
  const { data: devices, error } = await db.from("push_devices").select("id, user_id, kind, token, keys, tz").eq("summaries", true).order("updated_at", { ascending: true }).limit(10_000);
  if (error) return json(500, { error: "Couldn't read devices" });

  const byUser = new Map<string, Device[]>();
  for (const d of (devices ?? []) as Device[]) byUser.set(d.user_id, [...(byUser.get(d.user_id) ?? []), d]);

  const now = new Date();
  let sent = 0;
  let removed = 0;

  for (const [userId, list] of byUser) {
    const { data: user } = await db.from("users").select("push_prefs").eq("id", userId).maybeSingle();
    const prefs = readPrefs(user?.push_prefs);
    // The person's clock: their most recently registered device's zone.
    const clock = localClock(now, list[list.length - 1]!.tz);
    const kinds = dueKinds(prefs, clock.hour);
    if (kinds.length === 0) continue;

    const tasks = () => db.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("deleted", false).eq("status", "pending").or("repeat.eq.none,origin_task_id.not.is.null");
    const [today, overdue, deadlines] = await Promise.all([
      tasks().eq("due_date", clock.day),
      tasks().lt("due_date", clock.day),
      db.from("spaces").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("deleted", false).eq("archived", false).gte("due_date", clock.day).lte("due_date", addDays(clock.day, 2)),
    ]);
    const msgs = messages(kinds, { today: today.count ?? 0, overdue: overdue.count ?? 0, deadlines: deadlines.count ?? 0 });
    if (msgs.length === 0) continue;

    // Claim each message for this local day first: a second run this hour gets nothing back.
    const { data: claimed } = await db
      .from("push_log")
      .upsert(msgs.map((m) => ({ user_id: userId, kind: m.kind, day: clock.day })), { onConflict: "user_id,kind,day", ignoreDuplicates: true })
      .select("kind");
    const fresh = msgs.filter((m) => (claimed ?? []).some((c: { kind: string }) => c.kind === m.kind));
    if (fresh.length === 0) continue;

    for (const d of list) {
      const dead = d.kind === "expo" ? await sendExpo(d, fresh) : webReady ? await sendWeb(d, fresh) : false;
      if (dead) {
        await db.from("push_devices").delete().eq("id", d.id);
        removed++;
      } else sent += fresh.length;
    }
  }

  // Keep the log and the rate-limit counters short (both are only read for the last day or two).
  const cutoff = addDays(now.toISOString().slice(0, 10), -3);
  await db.from("push_log").delete().lt("day", cutoff);
  await db.from("rate_limits").delete().lt("day", cutoff);
  return json(200, { sent, removed });
});

type Db = ReturnType<typeof createClient>;
interface DueReminder {
  task_id: string;
  user_id: string;
  title: string;
  due_time: string | null;
  at: string;
}

/** Task reminders due in the last 15 minutes (so a missed run or two still sends), each sent once. */
async function sendTaskReminders(db: Db, webReady: boolean): Promise<Response> {
  const now = Date.now();
  const { data: due, error } = await db.rpc("due_task_reminders", { p_from: new Date(now - 15 * 60_000).toISOString(), p_to: new Date(now).toISOString() });
  if (error) return json(500, { error: "Couldn't read reminders" });
  const rows = (due ?? []) as DueReminder[];
  let sent = 0;
  let removed = 0;
  if (rows.length > 0) {
    // Claim first: a run that overlaps this one gets nothing back for the same reminder.
    const { data: claimed } = await db
      .from("task_reminder_log")
      .upsert(rows.map((r) => ({ task_id: r.task_id, user_id: r.user_id, at: r.at })), { onConflict: "task_id,user_id,at", ignoreDuplicates: true })
      .select("task_id, user_id, at");
    const key = (r: { task_id: string; user_id: string; at: string }) => `${r.task_id}@${r.user_id}@${new Date(r.at).getTime()}`;
    const mine = new Set(((claimed ?? []) as { task_id: string; user_id: string; at: string }[]).map(key));
    const fresh = rows.filter((r) => mine.has(key(r)));
    const users = [...new Set(fresh.map((r) => r.user_id))];
    const { data: devices } = users.length
      ? await db.from("push_devices").select("id, user_id, kind, token, keys, tz").eq("tasks", true).in("user_id", users)
      : { data: [] };
    for (const d of (devices ?? []) as Device[]) {
      const msgs = fresh.filter((r) => r.user_id === d.user_id).map(taskMessage);
      const dead = d.kind === "expo" ? await sendExpo(d, msgs) : webReady ? await sendWeb(d, msgs) : false;
      if (dead) {
        await db.from("push_devices").delete().eq("id", d.id);
        removed++;
      } else sent += msgs.length;
    }
  }
  await db.from("task_reminder_log").delete().lt("sent_at", new Date(now - 3 * 86_400_000).toISOString());
  return json(200, { sent, removed });
}

/** Send to a phone through Expo. True when the device is gone (uninstalled, token expired). */
async function sendExpo(d: Device, msgs: Message[]): Promise<boolean> {
  const token = Deno.env.get("EXPO_ACCESS_TOKEN");
  try {
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      // "reminders": the app's high-importance Android channel, so it shows as a banner.
      body: JSON.stringify(msgs.map((m) => ({ to: d.token, title: m.title, body: m.body, data: { url: m.url, ...(m.taskId ? { taskId: m.taskId } : {}) }, sound: "default", priority: "high", channelId: "reminders" }))),
    });
    const out = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    return (out.data ?? []).some((t) => t.status === "error" && t.details?.error === "DeviceNotRegistered");
  } catch {
    return false;
  }
}

/** Send to a browser with Web Push. True when the subscription is gone (404/410). */
async function sendWeb(d: Device, msgs: Message[]): Promise<boolean> {
  if (!d.keys?.p256dh || !d.keys.auth) return true;
  for (const m of msgs) {
    try {
      await webpush.sendNotification({ endpoint: d.token, keys: { p256dh: d.keys.p256dh, auth: d.keys.auth } }, JSON.stringify(m), { TTL: 3600 });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) return true;
    }
  }
  return false;
}
