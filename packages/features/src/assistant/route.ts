/**
 * The Nox assistant's first pass, on the device and free: what did the person ask for? Clear commands
 * ("note this…", "remind me to…", "idea: …", a link, a question) are understood here with no AI call.
 * One sentence can hold several ("note the gate code is 4412 and remind me to call mum at 6"): each
 * command phrase starts a new item. Anything without a command phrase is `unsure`, and only that goes
 * to Nox AI.
 */

export type AssistantKind = "task" | "note" | "idea" | "link" | "question";

export interface RoutedItem {
  kind: AssistantKind;
  /** What to save or ask, with the command words taken off ("remind me to call mum" → "Call mum"). */
  text: string;
}

export interface Routed {
  items: RoutedItem[];
  /** No command phrase anywhere: the AI should decide (or, with AI off, it becomes a task). */
  unsure: boolean;
}

// Command phrases, longest first within a kind so "make a note that" wins over "note".
const TRIGGERS: { kind: Exclude<AssistantKind, "link" | "question">; phrases: string[] }[] = [
  {
    kind: "note",
    phrases: ["make a note that", "make a note of", "make a note", "take a note that", "take a note", "note this down", "note down", "note this", "note that", "write down that", "write down", "jot down", "note"],
  },
  {
    kind: "task",
    phrases: ["remind me to", "remind me that", "remind me about", "remind me", "set a reminder to", "set a reminder for", "set a reminder", "set reminder", "add a reminder", "don't forget to", "dont forget to", "i need to", "i have to", "i've got to", "i got to", "i gotta", "i must", "i should", "add a task to", "add a task", "add task", "new task", "task", "to-do", "todo", "to do"],
  },
  {
    kind: "idea",
    phrases: ["i have an idea for", "i have an idea", "i've got an idea", "new idea", "an idea", "idea", "what if"],
  },
];

/** Joining words that can sit before a command phrase ("…, and also remind me to…"). */
const JOIN = String.raw`(?:^|[.!?;,\n]\s*|\s+)(?:(?:and|also|then|plus|oh|ok|okay|please|hey nox|nox|can you|could you|would you)[,]?\s+)*`;
const QUESTION = /^(what|what's|whats|when|which|where|who|how|do i|did i|have i|am i|is there|are there|any|show me|tell me|list)\b/i;
const URL = /\bhttps?:\/\/[^\s<>"]+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|in|org|net|io|dev|app|co|ai|me|ly|be)(?:\/[^\s<>"]*)?/i;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATTERN = new RegExp(
  JOIN + "(" + TRIGGERS.flatMap((t) => t.phrases).sort((a, b) => b.length - a.length).map(escape).join("|") + String.raw`)\b[:,]?\s*`,
  "gi",
);
const kindOf = (phrase: string) => TRIGGERS.find((t) => t.phrases.includes(phrase.toLowerCase()))!.kind;

/** Tidy one item's words: no leading "that/to/:", no trailing "and"/punctuation, a capital first letter. */
function tidy(s: string, kind: AssistantKind): string {
  let t = s.trim().replace(/^(?:that|to|of|about)\s+/i, "").replace(/[\s,;]+(?:and|also|then)?$/i, "").trim();
  if (kind !== "question") t = t.replace(/[.!,;]+$/, "").trim();
  return t ? t[0]!.toUpperCase() + t.slice(1) : "";
}

export function routeUtterance(input: string): Routed {
  const text = input.replace(/\s+/g, " ").trim();
  if (!text) return { items: [], unsure: false };

  // Where each command phrase starts, and where its words begin.
  const hits: { at: number; body: number; kind: RoutedItem["kind"] }[] = [];
  for (const m of text.matchAll(PATTERN)) {
    const phrase = m[1]!;
    // "note" / "task" / "idea" alone only count at the start of the text or after a joining word,
    // so "the task force" or "a good idea" in the middle of a sentence aren't commands.
    const lead = m[0].slice(0, m[0].toLowerCase().lastIndexOf(phrase.toLowerCase()));
    const bare = /^(note|task|idea|todo|to do|to-do|an idea)$/i.test(phrase);
    if (bare && m.index !== 0 && !/(?:^|[.!?;,]\s*|\b(?:and|also|then|plus)\s+)$/i.test(lead)) continue;
    hits.push({ at: m.index!, body: m.index! + m[0].length, kind: kindOf(phrase) });
  }

  if (hits.length === 0) {
    const url = text.match(URL)?.[0];
    if (url && text.replace(url, "").replace(/\b(save|this|link|the|to|nox|please|add)\b/gi, "").trim().length < 3)
      return { items: [{ kind: "link", text: url }], unsure: false };
    if (QUESTION.test(text) || text.endsWith("?")) return { items: [{ kind: "question", text }], unsure: false };
    return { items: [{ kind: "task", text: tidy(text, "task") }], unsure: true };
  }

  const items: RoutedItem[] = [];
  // Words before the first command phrase ("Gate code 4412, note that") stay with the first item.
  const before = text.slice(0, hits[0]!.at).trim();
  hits.forEach((h, i) => {
    const end = i + 1 < hits.length ? hits[i + 1]!.at : text.length;
    let body = text.slice(h.body, end);
    if (i === 0 && before) body = `${before} ${body}`;
    // A command whose words are just a link saves the link.
    const url = body.match(URL)?.[0];
    const kind = url && body.replace(url, "").trim().length < 3 ? "link" : h.kind;
    const t = kind === "link" ? url! : tidy(body, kind);
    if (t) items.push({ kind, text: t });
  });
  return { items, unsure: false };
}
