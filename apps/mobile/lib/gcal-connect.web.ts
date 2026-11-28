import { GcalRepository } from "@nox/api";
import { isTauri } from "@nox/db";
import { openExternal } from "./open-external";
import { webBase } from "./web-base";

/**
 * Browser: go to Google's consent page in this tab; it comes back to Settings with ?gcal=connected.
 * Desktop app: open it in the default browser; it ends on Nox's "connected — close this tab" page
 * (or nox://settings when the web address isn't known). Settings re-checks when Nox is back in focus.
 */
export async function connectGoogleCalendar(): Promise<"connected" | "cancelled" | "error" | "pending"> {
  try {
    if (isTauri()) {
      const base = webBase();
      await openExternal(await GcalRepository.start(base ? `${base}/connected` : "nox://settings"));
      return "pending";
    }
    window.location.assign(await GcalRepository.start(`${window.location.origin}/settings`));
    return "pending";
  } catch {
    return "error";
  }
}
