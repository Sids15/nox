import { usePrefs } from "@nox/features";
import { useEffect } from "react";
import { refreshPush } from "./push";

/** Once per sign-in and whenever a reminder setting changes, tell the server what this device
 *  wants (its push address, time zone, task reminders, summaries). */
export function usePushSync(signedIn: boolean): void {
  const on = usePrefs((s) => s.serverPush);
  const tasks = usePrefs((s) => s.taskReminders);
  useEffect(() => {
    if (signedIn) void refreshPush();
  }, [signedIn, on, tasks]);
}
