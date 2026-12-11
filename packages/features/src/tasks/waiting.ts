/** "Waiting on": a task stuck on someone else. Nox reminds you to chase them after this many days. */
export const CHASE_AFTER_DAYS = 3;

/** When to remind you to chase: 10 AM, three days after you started waiting. */
export function chaseAt(since: Date): Date {
  const d = new Date(since);
  d.setDate(d.getDate() + CHASE_AFTER_DAYS);
  d.setHours(10, 0, 0, 0);
  return d;
}

/** "since today", "for 1 day", "for 4 days" (calendar days, in local time). */
export function waitingFor(sinceIso: string, now: Date): string {
  const s = new Date(sinceIso);
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(s.getFullYear(), s.getMonth(), s.getDate()).getTime()) / 86_400_000);
  return days <= 0 ? "since today" : `for ${days} ${days === 1 ? "day" : "days"}`;
}

/** A friendly nudge to send them, in your words to edit before sending. */
export function chaseMessage(name: string, title: string): string {
  return `Hi ${name.trim().split(/\s+/)[0] || "there"}, just checking in on “${title.trim()}”. Any update?`;
}
