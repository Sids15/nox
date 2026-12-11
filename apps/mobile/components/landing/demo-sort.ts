import { parseQuickAdd } from "@nox/features/src/tasks/parse-quick-add";
import type { Task } from "@nox/types";
import { formatTime12, relativeDayLabel } from "@nox/utils";

/**
 * The landing page's try-it box: decides where a typed thought would go in Nox, the way the brain dump
 * files things, without an account or an AI call. Nothing is saved anywhere. Tasks reuse the app's own
 * quick-add parser, so "remind me to pay rent friday 9am" gets the same date and time it would in the app.
 */
export type Sorted =
  | { kind: "task"; title: string; date: string; time: string | null; priority?: Task["priority"]; reply: string }
  | { kind: "idea" | "note" | "link"; reply: string }
  | { kind: "question"; reply: string };

const IDEA = /^idea\b[\s:,-]*/i;
const NOTE = /^(note( this| that| down)?|jot( this| down)?)\b[\s:,-]*/i;
const LINK = /(https?:\/\/\S+|www\.\S+|\b[a-z0-9-]+\.(com|in|org|io|dev|app|net|co|me)\b)/i;
const QUESTION = /^(what|when|where|who|how|why|which|do|did|does|is|are|can|could|should)\b/i;
const TASK_LEAD = /^(please\s+)?(remind me (to|that|about)|remember to|don'?t forget to|add (a )?task:?|to-?do:?|task:?)\s*/i;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function sortThought(input: string, today: string): Sorted | null {
  const text = input.trim();
  if (!text) return null;
  if (IDEA.test(text) && text.replace(IDEA, "")) return { kind: "idea", reply: "Saved it as an idea." };
  if (NOTE.test(text) && text.replace(NOTE, "")) return { kind: "note", reply: "Saved it as a note." };
  if (LINK.test(text)) return { kind: "link", reply: "Saved the link, with its title and preview." };
  if (text.endsWith("?") || QUESTION.test(text)) {
    return { kind: "question", reply: "Sign up and ask me this. I answer from your own tasks, notes and links." };
  }

  const parsed = parseQuickAdd(text.replace(TASK_LEAD, "") || text, today);
  const date = parsed.date ?? today;
  const time = parsed.time ?? null;
  const when = relativeDayLabel(date, today);
  const at = time ? ` at ${formatTime12(time)}` : "";
  return {
    kind: "task",
    title: cap(parsed.title.replace(/[\s.]+$/, "")),
    date,
    time,
    priority: parsed.priority,
    reply: `Added for ${when}${at}.`,
  };
}

/** A pasted link for the Saved demo: "https://www.example.com/some-page" → domain "example.com",
 *  title "Some page" (the domain when there's no path). Null when it isn't a link. The app fetches the
 *  real title and preview; the landing page can't, so it makes a readable one from the address. */
export function titleFromUrl(raw: string): { domain: string; title: string } | null {
  const m = /^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/[^\s?#]*)?\/?$/i.exec(raw.trim());
  if (!m || !/\.[a-z]{2,}$/i.test(m[1]!)) return null;
  const last = (m[2] ?? "").split("/").filter(Boolean).pop();
  let words = last ?? "";
  try {
    words = decodeURIComponent(words);
  } catch {
    // a malformed %-escape: keep it as typed
  }
  words = words.replace(/\.\w+$/, "").replace(/[-_+]+/g, " ").trim();
  return { domain: m[1]!.toLowerCase(), title: words ? cap(words.toLowerCase()) : m[1]!.toLowerCase() };
}
