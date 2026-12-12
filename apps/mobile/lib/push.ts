import { PushRepository } from "@nox/api";
import { usePrefs } from "@nox/features";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { ensurePermission } from "./notifications";

/** Expo push tokens need the app's EAS project id (app.json → extra.eas.projectId, from `eas init`). */
const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;

/** Whether this build can receive server reminders at all. */
export const pushAvailable = !!projectId;
export const pushUnavailableReason = "This build isn't set up for push yet (it needs an EAS project).";

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

async function token(): Promise<string | null> {
  if (!projectId) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

/**
 * Tell the server what this phone wants, from the settings: task reminders (the "Task reminders"
 * switch, on by default — so a reminder set on another device still rings here) and the summaries
 * ("Reminders when Nox is closed"). Neither → the phone is forgotten. Records whether the server
 * now sends task reminders here, so the phone stops scheduling its own copies. Returns an error to
 * show, or null.
 */
export async function syncPush(ask = false): Promise<string | null> {
  const { taskReminders, serverPush, setPushTasks } = usePrefs.getState();
  if (!projectId) return pushUnavailableReason;
  const t = await token();
  if (!taskReminders && !serverPush) {
    setPushTasks(false);
    if (t) await PushRepository.unregister(t).catch(() => {});
    return null;
  }
  // Quietly (app start), never prompt: the notifications bridge asks once, then syncs again.
  const allowed = ask ? await ensurePermission() : (await Notifications.getPermissionsAsync().catch(() => null))?.granted === true;
  if (!allowed) {
    setPushTasks(false);
    return "Notifications are off for Nox in your phone's settings.";
  }
  if (!t) return "Couldn't get a push address for this phone. Try again later.";
  try {
    await PushRepository.register({ kind: "expo", token: t, tz: timeZone(), tasks: taskReminders, summaries: serverPush });
    setPushTasks(taskReminders);
    // The server sends the morning count now; the phone's own morning nudge would be a second one.
    if (serverPush && usePrefs.getState().morningSummary) usePrefs.getState().setNotif("morningSummary", false);
    return null;
  } catch {
    return "Couldn't save this phone. Check your connection.";
  }
}

/** The "Reminders when Nox is closed" switch turned on. */
export async function enablePush(): Promise<string | null> {
  return syncPush(true);
}

/** The switch turned off: task reminders (if on) keep coming. */
export async function disablePush(): Promise<void> {
  await syncPush();
}

/** Signing out: forget this phone entirely, so the next person here gets nothing of this account's. */
export async function forgetPush(): Promise<void> {
  // pushTasks is reset once signed out (_layout), not here: resetting it now would schedule the
  // leaving account's reminders on this phone for a moment.
  const t = await token();
  if (t) await PushRepository.unregister(t).catch(() => {});
}

/** Refresh the registration (token, time zone, what it wants) quietly, e.g. at app start. */
export async function refreshPush(): Promise<void> {
  await syncPush();
}
