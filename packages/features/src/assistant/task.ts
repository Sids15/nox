import type { TaskInput } from "@nox/types";
import { addDays } from "@nox/utils";
import { parseQuickAdd, quickAddRepeat } from "../tasks/parse-quick-add";

/** What Nox AI made of a message, when it was asked. Its day and time are only used where the words gave none. */
interface AiGuess {
  title?: string;
  date?: string;
  time?: string;
  priority?: TaskInput["priority"];
}

const REMIND = /\b(?:remind(?:er)?|don['’]?t (?:let me )?forget)\b/i;

/**
 * The task a spoken or typed request asks for. `words` is what to read the day, time and repeat from;
 * `said` is the whole message: "remind me…" also sets a reminder, at the task's time (9 AM without one).
 */
export function assistantTask(words: string, said: string, today: string, now: string, ai: AiGuess = {}): TaskInput {
  const p = parseQuickAdd(words, today, now);
  const time = p.time ?? ai.time ?? null;
  // A time with no day is the next time the clock says that.
  const date = p.date ?? (ai.date && ai.date >= today ? ai.date : time ? (time > now ? today : addDays(today, 1)) : null);
  const title = (ai.title ?? p.title).trim();
  // One already past never fires, but a repeat needs it: each later day copies its time.
  const ahead = `${date} ${time ?? "09:00"}` > `${today} ${now}` || !!p.repeat;
  const at = date && ahead && REMIND.test(said) ? new Date(`${date}T${time ?? "09:00"}:00`) : null;
  return {
    title: (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 200),
    notes: null,
    due_date: date,
    due_time: time,
    ...(p.duration ? { duration_minutes: p.duration } : {}),
    reminder_times: at ? [at.toISOString()] : [],
    priority: p.priority ?? ai.priority ?? "medium",
    ...quickAddRepeat(p),
  };
}
