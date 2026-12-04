import type { Task } from "@nox/types";
import { addDays, dayOfWeek } from "@nox/utils";

/**
 * Natural-language quick add: pulls a due date, time, priority and repeat rule out of a typed task
 * title — "Call mum tomorrow 6pm !high" → title "Call mum", tomorrow, 18:00, high — the way Todoist's
 * Smart Quick Add and TickTick's smart date parsing do. Pure and locale-free (English), so it is unit
 * tested and runs on every keystroke.
 *
 * Recognised:
 * - dates: today, tonight, tomorrow/tmr/tmrw, the day after tomorrow, weekday names (next occurrence;
 *   today counts), this/next weekend, "next week" (next Monday), "in N days|weeks|hours|minutes",
 *   "Nov 21" / "21 Nov" / "the 21st of November", "on the 21st", "on 21/11" (day first)
 * - times: 6pm, 6:30pm, 6.30 pm, 18:00, noon, "at 6" (the likelier half of the day), "tomorrow
 *   morning", "7 in the evening"
 * - priority: !high/!h/!1/p1, !medium/!med/!m/!2/p2, !low/!l/!3/p3
 * - repeat: daily / every day, weekdays / every weekday, weekly / every week,
 *   every <weekday>[, <weekday>…]
 * - length: "for 30 minutes", "45 min", "an hour", "half an hour", "1.5 hrs", "1h 30m" (5 min–24 h;
 *   "in 30 minutes" is not a length)
 *
 * Matches are removed from the title. Only whole words match ("monday" inside "mondays" does not),
 * and a title that would be left empty is not parsed at all — "Today" stays a task called "Today".
 */

export type QuickAddField = "date" | "time" | "priority" | "repeat" | "duration";

export interface QuickAddResult {
  /** The title with recognised phrases removed. */
  title: string;
  date?: string;
  time?: string;
  priority?: Task["priority"];
  repeat?: { kind: Exclude<Task["repeat"], "none">; weekdays?: number[] };
  /** How long it takes, in minutes. */
  duration?: number;
  /** The phrases that were recognised, in the order they appear, with their [start, end) offsets in
   *  the input — so the UI can highlight them in place. */
  matched: { field: QuickAddField; text: string; start: number; end: number }[];
}

const WEEKDAYS: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6,
  june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10,
  october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const WD = Object.keys(WEEKDAYS).sort((a, b) => b.length - a.length).join("|");
/** Bare weekday words that are safe without "on"/"next": the full names. "sun", "sat" and "wed"
 *  are everyday words ("sun cream", "I sat"), so abbreviations need a prefix. */
const WD_FULL = "sunday|monday|tuesday|wednesday|thursday|friday|saturday";
const MO = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");

const pad = (n: number) => String(n).padStart(2, "0");

/** The next date on/after `today` that falls on weekday `dow`. */
function nextWeekday(today: string, dow: number): string {
  return addDays(today, (dow - dayOfWeek(today) + 7) % 7);
}

/** Month+day → that date in `inYear`, or the next one on/after today (rolling into next year). */
function monthDay(today: string, month: number, day: number, inYear?: string): string | null {
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  const year = Number(today.slice(0, 4));
  for (const y of inYear ? [Number(inYear.length === 2 ? `20${inYear}` : inYear)] : [year, year + 1]) {
    const d = new Date(y, month - 1, day);
    if (d.getMonth() !== month - 1) return null; // e.g. Feb 30
    const key = `${y}-${pad(month)}-${pad(day)}`;
    if (key >= today) return key;
  }
  return null;
}

/** "the 8th" → the next 8th on/after today, skipping months too short to have one. */
function nextDayOfMonth(today: string, day: number): string | null {
  const [y, m] = today.split("-").map(Number) as [number, number];
  for (let i = 0; i < 3; i++) {
    const d = new Date(y, m - 1 + i, day);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    if (d.getDate() === day && key >= today) return key;
  }
  return null;
}

const COUNT: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, "half an": 0.5 };
const N = `\\d{1,3}|half an|${Object.keys(COUNT).filter((w) => w !== "half an").sort((a, b) => b.length - a.length).join("|")}`;
const count = (w: string) => COUNT[w.toLowerCase()] ?? Number(w);

type Part = "morning" | "afternoon" | "evening" | "night";
const PART = "morning|afternoon|evening|night";
const PART_TIME: Record<Part, string> = { morning: "09:00", afternoon: "14:00", evening: "18:00", night: "20:00" };

/** An hour with no am/pm: the part of the day decides, else 1–6 is the afternoon. */
function looseHour(h: number, m: number, part: Part | undefined): string | null {
  if (h < 1 || h > 12) return to24(h, m, undefined);
  const pm = part ? part !== "morning" && !(part === "night" && h === 12) : h <= 6 || h === 12;
  return to24(h, m, pm ? "pm" : "am");
}

function to24(h: number, m: number, ampm: string | undefined): string | null {
  if (m > 59) return null;
  if (ampm) {
    if (h < 1 || h > 12) return null;
    const pm = ampm.toLowerCase().startsWith("p");
    h = (h % 12) + (pm ? 12 : 0);
  } else if (h > 23) {
    return null;
  }
  return `${pad(h)}:${pad(m)}`;
}

/** What's read so far, with notes the rules leave each other. */
interface Draft extends QuickAddResult {
  now: string;
  part?: Part;
  tonight?: boolean;
  /** The time was a bare hour in the morning: "at 9" said at 3 PM means 9 PM. */
  loose?: boolean;
}

interface Rule {
  field: QuickAddField;
  /** Rules with the same key exclude each other; the field unless set. */
  key?: string;
  re: RegExp;
  apply: (m: RegExpExecArray, today: string, out: Draft) => boolean;
}

// Ordered most-specific first; each rule claims its text, so later rules can't double-match it.
// `(?<![\w!])` / `(?![\w])` are the whole-word guards.
const B = "(?<![\\w!])";
const E = "(?![\\w'’])"; // also stops "today" matching inside "today's"

const RULES: Rule[] = [
  // ── repeat ──
  {
    field: "repeat",
    re: new RegExp(`${B}every\\s+((?:${WD})(?:\\s*(?:,|and|&)\\s*(?:${WD}))*)${E}`, "i"),
    apply: (m, _t, out) => {
      const days = [...new Set(m[1]!.toLowerCase().split(/\s*(?:,|and|&)\s*/).map((w) => WEEKDAYS[w.trim()]!))]
        .filter((d) => d !== undefined)
        .sort((a, b) => a - b);
      out.repeat = { kind: "custom", weekdays: days };
      return true;
    },
  },
  { field: "repeat", re: new RegExp(`${B}(?:every\\s+weekday|weekdays)${E}`, "i"), apply: (_m, _t, out) => ((out.repeat = { kind: "weekdays" }), true) },
  { field: "repeat", re: new RegExp(`${B}(?:every\\s+day|daily)${E}`, "i"), apply: (_m, _t, out) => ((out.repeat = { kind: "daily" }), true) },
  { field: "repeat", re: new RegExp(`${B}(?:every\\s+week|weekly)${E}`, "i"), apply: (_m, _t, out) => ((out.repeat = { kind: "weekly" }), true) },

  // ── priority ──
  {
    field: "priority",
    re: /(?<![\w])(?:!(high|h|1|medium|med|m|2|low|l|3)|p([123]))(?![\w'’])/i,
    apply: (m, _t, out) => {
      const v = (m[1] ?? m[2]!).toLowerCase();
      out.priority = ["high", "h", "1"].includes(v) ? "high" : ["low", "l", "3"].includes(v) ? "low" : "medium";
      return true;
    },
  },

  // ── part of the day ── (before dates: "tomorrow morning" needs its "tomorrow" still there)
  {
    field: "time",
    re: new RegExp(`(?<![\\w:.])(?:at\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s+(?:in\\s+the|at)\\s+(${PART})${E}`, "i"),
    apply: (m, _t, out) => {
      const t = looseHour(Number(m[1]), Number(m[2] ?? 0), m[3]!.toLowerCase() as Part);
      if (!t) return false;
      out.time = t;
      return true;
    },
  },
  {
    field: "time",
    key: "part",
    re: new RegExp(`(?:(?<=(?:tomorrow|tmrw?|today|${WD_FULL})\\s+)|(?<![\\w])(?:in\\s+the|(this))\\s+)(${PART})${E}`, "i"),
    apply: (m, today, out) => {
      out.part = m[2]!.toLowerCase() as Part;
      if (m[1]) out.date = today; // "this evening"
      return true;
    },
  },

  // ── dates ──
  {
    field: "date",
    re: new RegExp(`${B}(?:on\\s+)?(${MO})\\.?\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?${E}`, "i"),
    apply: (m, today, out) => {
      const d = monthDay(today, MONTHS[m[1]!.toLowerCase()]!, Number(m[2]), m[3]);
      if (!d) return false;
      out.date = d;
      return true;
    },
  },
  {
    field: "date",
    re: new RegExp(`${B}(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MO})(?:,?\\s+(20\\d\\d))?${E}`, "i"),
    apply: (m, today, out) => {
      const d = monthDay(today, MONTHS[m[2]!.toLowerCase()]!, Number(m[1]), m[3]);
      if (!d) return false;
      out.date = d;
      return true;
    },
  },
  {
    // "on 8/12", day first; only after on/for/by/due, so "1/2 cup" and "24/7" stay text.
    field: "date",
    re: /(?<![\w])(?:on|for|by|due)\s+(\d{1,2})([/-])(\d{1,2})(?:\2(20\d\d|\d\d))?(?![\w/-])/i,
    apply: (m, today, out) => {
      const d = monthDay(today, Number(m[3]), Number(m[1]), m[4]);
      if (!d) return false;
      out.date = d;
      return true;
    },
  },
  {
    // "on the 8th", but not "on the 2nd floor": what follows must not be the thing it counts.
    field: "date",
    re: /(?<![\w])(?:on|for|by|due)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)(?=\s*(?:$|[,.;!?]|(?:at|to|for|in the|around)\b|\d))/i,
    apply: (m, today, out) => {
      const d = nextDayOfMonth(today, Number(m[1]));
      if (!d) return false;
      out.date = d;
      return true;
    },
  },
  {
    field: "date",
    re: new RegExp(`(?<![\\w])in\\s+(${N})\\s*(minutes?|mins?|hours?|hrs?)(?![\\w'’])`, "i"),
    apply: (m, today, out) => {
      const [h, min] = out.now.split(":").map(Number) as [number, number];
      const total = h * 60 + min + Math.round(count(m[1]!) * (m[2]!.toLowerCase().startsWith("h") ? 60 : 1));
      out.date = addDays(today, Math.floor(total / 1440));
      out.time = `${pad(Math.floor((total % 1440) / 60))}:${pad(total % 60)}`;
      return true;
    },
  },
  {
    field: "date",
    re: new RegExp(`(?<![\\w])in\\s+(${N})\\s+(days?|weeks?)(?![\\w'’])`, "i"),
    apply: (m, today, out) => {
      const n = count(m[1]!) * (m[2]!.toLowerCase().startsWith("w") ? 7 : 1);
      if (n < 1) return false;
      out.date = addDays(today, n);
      return true;
    },
  },
  {
    field: "date",
    re: /(?<![\w])next\s+week(?![\w'’])/i,
    apply: (_m, today, out) => ((out.date = addDays(today, ((8 - dayOfWeek(today)) % 7) || 7)), true),
  },
  {
    field: "date",
    re: /(?<![\w])tonight(?![\w'’])/i,
    apply: (_m, today, out) => {
      out.date = today;
      out.tonight = true; // 8 PM unless a time is typed too ("tonight at 10pm")
      return true;
    },
  },
  {
    field: "date",
    re: /(?<![\w])(this|next)\s+weekend(?![\w'’])/i,
    apply: (m, today, out) => ((out.date = addDays(nextWeekday(today, 6), m[1]!.toLowerCase() === "next" ? 7 : 0)), true),
  },
  { field: "date", re: /(?<![\w])(?:the\s+)?day\s+after\s+tomorrow(?![\w'’])/i, apply: (_m, today, out) => ((out.date = addDays(today, 2)), true) },
  { field: "date", re: /(?<![\w])today(?![\w'’])/i, apply: (_m, today, out) => ((out.date = today), true) },
  { field: "date", re: /(?<![\w])(?:tomorrow|tmrw?)(?![\w'’])/i, apply: (_m, today, out) => ((out.date = addDays(today, 1)), true) },
  {
    field: "date",
    re: new RegExp(`${B}(?:(?:on|next|this)\\s+(${WD})|(${WD_FULL}))${E}`, "i"),
    apply: (m, today, out) => ((out.date = nextWeekday(today, WEEKDAYS[(m[1] ?? m[2])!.toLowerCase()]!)), true),
  },

  // ── length ── (before times, so "for 2 hours" isn't half-read as anything else)
  {
    field: "duration",
    re: /(?<![\w!])(?<!\bin\s{1,3})(?:for\s+)?(?:(half\s+an?|an?|\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?:\s*(?:and\s+)?(\d{1,2})\s*(?:minutes?|mins?|m))?|(\d{1,3})\s*(?:minutes?|mins?|m))(?![\w'’])/i,
    apply: (m, _t, out) => {
      let min: number;
      if (m[3] !== undefined) min = Number(m[3]);
      else {
        const h = m[1]!.toLowerCase();
        const hours = h.startsWith("half") ? 0.5 : h === "a" || h === "an" ? 1 : Number(h);
        min = Math.round(hours * 60) + Number(m[2] ?? 0);
      }
      if (!(min >= 5 && min <= 1440)) return false;
      out.duration = min;
      return true;
    },
  },

  // ── times ──
  { field: "time", re: /(?<![\w])(?:at\s+)?noon(?![\w'’])/i, apply: (_m, _t, out) => ((out.time = "12:00"), true) },
  {
    field: "time",
    re: /(?<![\w:.])(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)(?![\w'’])/i,
    apply: (m, _t, out) => {
      const t = to24(Number(m[1]), Number(m[2] ?? 0), m[3]);
      if (!t) return false;
      out.time = t;
      return true;
    },
  },
  {
    field: "time",
    re: /(?<![\w:.])(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?![\w:])/i,
    apply: (m, _t, out) => ((out.time = `${pad(Number(m[1]))}:${m[2]}`), true),
  },
  {
    // "at 6": only where a time would end, so "look at 3 flats" stays text.
    field: "time",
    re: /(?<![\w])at\s+(\d{1,2})(?:\s*o['’]?clock)?(?=\s*(?:$|[,;!?]|\.(?!\d)|(?:on|to|for|with|and)\b))/i,
    apply: (m, _t, out) => {
      const h = Number(m[1]);
      const part = out.part ?? (out.tonight ? "night" : undefined);
      const t = h >= 1 ? looseHour(h, 0, part) : null;
      if (!t) return false;
      out.time = t;
      out.loose = !part && h >= 7 && h <= 11;
      return true;
    },
  },
];

/** Words that lead into a date ("for the 8th", "by friday") and mean nothing once it's taken out. */
const LEAD_IN = /(?<![\w])(?:on|for|by|due|until|till|before)\s+(?:the\s+)?$/i;

const clock = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** A recognised repeat, in the shape a task stores it. */
export function quickAddRepeat(p: QuickAddResult): Pick<Task, "repeat" | "repeat_config"> {
  return { repeat: p.repeat?.kind ?? "none", repeat_config: p.repeat?.kind === "custom" ? { weekdays: p.repeat.weekdays ?? [] } : null };
}

/** `now` ("HH:MM") is what "in 20 minutes" counts from. */
export function parseQuickAdd(input: string, today: string, now: string = clock()): QuickAddResult {
  const plain: QuickAddResult = { title: input.trim(), matched: [] };
  let draft: Draft = { ...plain, now };
  let rest = input;
  const spans: { start: number; end: number; field: QuickAddField; text: string }[] = [];
  const claimed = new Set<string>();

  for (const rule of RULES) {
    const key = rule.key ?? rule.field;
    if (claimed.has(key)) continue; // one value per field: the most specific rule wins
    const m = rule.re.exec(rest);
    if (!m) continue;
    const trial: Draft = { ...draft };
    if (!rule.apply(m, today, trial)) continue;
    draft = trial;
    claimed.add(key);
    const lead = rule.field === "date" ? (LEAD_IN.exec(rest.slice(0, m.index))?.[0].length ?? 0) : 0;
    const start = m.index - lead;
    const end = m.index + m[0].length;
    spans.push({ start, end, field: rule.field, text: rest.slice(start, end).trim() });
    // Blank the claimed text (same length) so indices stay valid and nothing re-matches it.
    rest = rest.slice(0, start) + " ".repeat(end - start) + rest.slice(end);
  }

  if (spans.length === 0) return plain;
  const { now: _now, part, loose, tonight, ...out } = draft;
  if (out.time === undefined && (part || tonight)) out.time = PART_TIME[part ?? "night"];
  if (loose && out.time && out.time <= now && (out.date ?? today) === today) out.time = `${Number(out.time.slice(0, 2)) + 12}:${out.time.slice(3)}`;

  const title = rest.replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim().replace(/^[,;:\-–—]+\s*|\s*[,;:\-–—]+$/g, "")
    // "on 8th dec to pay rent" → "pay rent"
    .replace(spans.some((x) => !input.slice(0, x.start).trim()) ? /^to\s+/i : /^$/, "");
  // Never parse a title down to nothing.
  if (!title) return plain;

  // A repeat with no date anchors on the first day the rule hits (today counts).
  if (out.repeat && out.date === undefined) {
    const days = out.repeat.kind === "custom" ? out.repeat.weekdays ?? [] : [];
    if (days.length) {
      out.date = days.map((d) => nextWeekday(today, d)).sort()[0];
    } else if (out.repeat.kind === "weekdays") {
      const dow = dayOfWeek(today);
      out.date = addDays(today, dow === 6 ? 2 : dow === 0 ? 1 : 0);
    } else {
      out.date = today;
    }
  }

  out.title = title;
  out.matched = spans
    .sort((a, b) => a.start - b.start)
    .map(({ field, start, end }) => {
      // Trim the claimed span to the phrase itself (rules may have eaten surrounding whitespace).
      const raw = input.slice(start, end);
      const lead = raw.length - raw.trimStart().length;
      const text = raw.trim();
      return { field, text, start: start + lead, end: start + lead + text.length };
    });
  return out;
}
