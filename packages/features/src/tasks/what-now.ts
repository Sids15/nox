import type { Task } from "@nox/types";
import { formatTime12 } from "@nox/utils";
import { minutesToTime, timeToMinutes } from "./day-plan";

export interface NowPick {
  task: Task;
  /** One or two short sentences: the free time, then why this task. */
  reason: string;
}

export interface NowOptions {
  today: string;
  /** Minutes after midnight, now. */
  nowMin: number;
  /** Today's calendar events as [start, end] minutes. */
  busy: [number, number][];
  /** Tasks already passed over with "Not this one". */
  skip: ReadonlySet<string>;
}

const DEFAULT_MINUTES = 30;
/** A task timed more than this far ahead is for later, not now. */
const LATER_MIN = 60;

const length = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

/**
 * "What should I do now?": one task, chosen from what's open today or before, fitted to the time
 * until the next thing on your calendar. Overdue first, then due today, then priority; a task that
 * fits the free time beats one that doesn't. Null when there's nothing to suggest.
 */
export function pickNow(tasks: Task[], o: NowOptions): NowPick | null {
  const timed = tasks
    .filter((t) => t.due_date === o.today && t.due_time && t.status !== "complete")
    .map((t) => timeToMinutes(t.due_time!.slice(0, 5)));
  const nextStart = [...o.busy.map(([s]) => s), ...timed].filter((s) => s > o.nowMin).sort((a, b) => a - b)[0];
  const inMeeting = o.busy.some(([s, e]) => s <= o.nowMin && e > o.nowMin);
  const free = nextStart === undefined ? null : nextStart - o.nowMin;

  let best: { task: Task; score: number; why: string } | null = null;
  for (const t of tasks) {
    if (t.status === "complete" || t.deleted || o.skip.has(t.id) || t.waiting_on) continue;
    if (t.repeat !== "none" && t.origin_task_id === null) continue; // a repeating task's template
    if (t.due_date && t.due_date > o.today) continue;
    const at = t.due_date === o.today && t.due_time ? timeToMinutes(t.due_time.slice(0, 5)) : null;
    if (at !== null && at - o.nowMin > LATER_MIN) continue;

    const minutes = t.duration_minutes || DEFAULT_MINUTES;
    let score = 0;
    let why = "";
    if (t.due_date && t.due_date < o.today) {
      score = 100;
      why = "It's overdue.";
    } else if (at !== null && at <= o.nowMin) {
      score = 90;
      why = `It was due at ${formatTime12(minutesToTime(at))}.`;
    } else if (t.due_date === o.today) {
      score = 60;
      why = "It's due today.";
    }
    score += t.priority === "high" ? 30 : t.priority === "medium" ? 10 : 0;
    if (!why && t.priority === "high") why = "It's high priority.";
    if (free !== null) score += minutes <= free ? 15 : -40;
    if (!why) why = minutes <= 15 ? "It's a quick one." : "It's next on your list.";
    if (!best || score > best.score || (score === best.score && t.created_at < best.task.created_at)) best = { task: t, score, why };
  }
  if (!best) return null;

  const window =
    inMeeting ? "" : free !== null && nextStart !== undefined ? `You've got ${length(free)} before ${formatTime12(minutesToTime(nextStart))}. ` : "";
  return { task: best.task, reason: `${window}${best.why}` };
}
