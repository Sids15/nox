import { useSessionStore } from "../auth/session-store";
import { planOf, type Plan } from "./plan";

/** The signed-in account's plan ("free" until billing marks it Pro). */
export function usePlan(): Plan {
  return useSessionStore((s) => planOf(s.session?.user.app_metadata));
}
