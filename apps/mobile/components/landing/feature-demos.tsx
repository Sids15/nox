import { useThemeColors } from "@nox/features";
import { addDays, todayKey, weekdayShort } from "@nox/utils";
import { Bookmark, Check, Play, Plane } from "lucide-react-native";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { titleFromUrl } from "./demo-sort";
import { Appear, Bubble, CheckRow, Filed, Frame, Pill, TAB, useStill } from "./mocks";

/**
 * The landing page's feature demos. Each one works like its screen in the app, on made-up data, in
 * the page only: ask Nox a question, switch the calendar and tick off a block, check off a packing
 * list and set an idea's priority, filter and save links, tick off a shared space's tasks.
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/* ── Talk to Nox: questions answered from your own things ─────────────────────────────────────── */

const ASK: { q: string; a: string; from?: string; where?: string }[] = [
  { q: "when is the Goa trip again?", a: "12 to 15 March, with Priya, Aarav and Meera. Two things are still open: book the hostel, and reply about the dates.", from: "From your Goa trip space" },
  { q: "note this: hostel near Anjuna, ₹900 a night", a: "Added to the Goa trip notes.", where: "Notes" },
  { q: "what's due this week?", a: "The internship application today at 2:00 PM, and rent on Monday.", from: "From your tasks" },
  { q: "what was my elevator pitch?", a: "“I build small, fast apps that people actually keep using.”", from: "From Saved" },
];

export function AskMock() {
  const still = useStill();
  const [shown, setShown] = useState<{ key: number; i: number }[]>([
    { key: 0, i: 0 },
    { key: 1, i: 1 },
  ]);
  const next = useRef(2);
  const ask = (i: number) => setShown((s) => [...s, { key: next.current++, i }].slice(-2));
  const asked = new Set(shown.map((s) => s.i));

  return (
    <Frame style={{ padding: 22, gap: 10 }}>
      {shown.map(({ key, i }) => {
        const qa = ASK[i]!;
        return (
          <Appear key={key} still={still || key < 2}>
            <View style={{ gap: 10 }}>
              <Bubble from="me">{qa.q}</Bubble>
              <Bubble from="nox">
                {qa.where ? (
                  <Filed text={qa.a} where={qa.where} />
                ) : (
                  <View className="gap-1.5">
                    <Text className="text-ink text-[14px] leading-[20px]">{qa.a}</Text>
                    <Text className="text-ink-3 text-[12px] font-medium">{qa.from}</Text>
                  </View>
                )}
              </Bubble>
            </View>
          </Appear>
        );
      })}
      <View className="border-line mt-2 flex-row flex-wrap gap-1.5 border-t pt-3">
        {ASK.map((qa, i) => (asked.has(i) ? null : <Pill key={qa.q} label={qa.q} onPress={() => ask(i)} a11y={`Ask Nox: ${qa.q}`} />))}
      </View>
    </Frame>
  );
}

/* ── Calendar: day or three days, tick a block off ───────────────────────────────────────────── */

const HOURS = ["9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM"];
const ROW = 54;
type Block = { id: string; day: number; start: number; len: number; title: string; time: string; kind: "medium" | "busy" | "accent" | "success" };
const BLOCKS: Block[] = [
  { id: "standup", day: 0, start: 0.5, len: 1, title: "Team stand-up", time: "9:30 – 10:30 AM", kind: "medium" },
  { id: "busy", day: 0, start: 2, len: 1.5, title: "Busy", time: "Google Calendar", kind: "busy" },
  { id: "intern", day: 0, start: 5, len: 1, title: "Submit the internship application", time: "2:00 PM", kind: "accent" },
  { id: "gym", day: 1, start: 0, len: 1, title: "Gym", time: "9:00 AM", kind: "success" },
  { id: "call", day: 1, start: 3, len: 1, title: "Goa planning call", time: "12:00 PM", kind: "accent" },
  { id: "laundry", day: 2, start: 2, len: 1, title: "Laundry", time: "11:00 AM", kind: "medium" },
];

export function CalendarMock() {
  const c = useThemeColors();
  const today = useMemo(() => todayKey(), []);
  const [three, setThree] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setDone((d) => {
      const n = new Set(d);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const tint = (k: Block["kind"]) => (k === "busy" ? { bg: c.chip, edge: c.ink3 } : { bg: `${c[k]}1F`, edge: c[k] });
  const days = three ? [0, 1, 2] : [0];
  const label = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <Frame style={{ padding: 20 }}>
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-ink text-[15px] font-semibold">{three ? "Next three days" : label}</Text>
        <View className="bg-chip flex-row rounded-[8px] p-[2px]" accessibilityRole="tablist">
          {[
            ["Day", false],
            ["3 days", true],
          ].map(([t, v]) => (
            <Pressable
              key={String(t)}
              onPress={() => setThree(v as boolean)}
              accessibilityRole="tab"
              aria-selected={three === v}
              className={`rounded-[6px] px-2.5 py-[3px] ${three === v ? "bg-surface" : ""}`}
            >
              <Text className={`text-[12px] font-semibold ${three === v ? "text-ink" : "text-ink-3"}`}>{t as string}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {three ? (
        <View className="mb-1 flex-row" style={{ paddingLeft: 52 }}>
          {days.map((d) => (
            <Text key={d} className={`flex-1 text-center text-[12px] font-semibold ${d === 0 ? "" : "text-ink-3"}`} style={d === 0 ? { color: c.accent } : null}>
              {d === 0 ? "Today" : cap(weekdayShort(addDays(today, d)))}
            </Text>
          ))}
        </View>
      ) : null}
      <View className="flex-row">
        <View style={{ width: 52, height: HOURS.length * ROW }}>
          {HOURS.map((h, i) => (
            <Text key={h} className="text-ink-3 absolute left-0 text-[11px] leading-[14px]" style={[TAB, { top: i * ROW - 7 }]}>
              {h}
            </Text>
          ))}
        </View>
        {days.map((d) => (
          <View key={d} className="flex-1" style={{ height: HOURS.length * ROW, marginLeft: d ? 6 : 0 }}>
            {HOURS.map((h, i) => (
              <View key={h} className="bg-line absolute left-0 right-0 h-px" style={{ top: i * ROW }} />
            ))}
            {BLOCKS.filter((b) => b.day === d).map((b) => {
              const t = tint(b.kind);
              const isDone = done.has(b.id);
              const busy = b.kind === "busy";
              return (
                <Pressable
                  key={b.id}
                  onPress={busy ? undefined : () => toggle(b.id)}
                  disabled={busy}
                  accessibilityRole={busy ? undefined : "checkbox"}
                  aria-checked={busy ? undefined : isDone}
                  accessibilityLabel={`${b.title}, ${b.time}`}
                  className="absolute justify-center rounded-[8px] px-2.5"
                  style={{ top: b.start * ROW + 4, height: b.len * ROW - 6, left: 0, right: 0, backgroundColor: t.bg, borderLeftWidth: 1, borderLeftColor: t.edge, opacity: isDone ? 0.55 : 1 }}
                >
                  <View className="flex-row items-center gap-1.5">
                    {isDone ? <Check size={12} color={t.edge} strokeWidth={3} /> : null}
                    <Text numberOfLines={1} className="text-ink flex-1 text-[13px] font-semibold leading-[17px]" style={isDone ? { textDecorationLine: "line-through" } : null}>
                      {b.title}
                    </Text>
                  </View>
                  {!three || b.len > 1 ? (
                    <Text numberOfLines={1} className="text-ink-2 text-[12px] leading-[16px]" style={TAB}>
                      {b.time}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
            {d === 0 ? (
              <View pointerEvents="none" className="absolute left-0 right-0 flex-row items-center" style={{ top: 3.6 * ROW }}>
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: c.accent, marginLeft: -4 }} />
                <View className="h-[1.5px] flex-1" style={{ backgroundColor: c.accent }} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </Frame>
  );
}

/* ── Notes and ideas: a checklist to tick, ideas to prioritise ───────────────────────────────── */

const PRIORITIES = ["No priority", "Low", "Medium", "High"] as const;

export function NotesMock({ wide }: { wide: boolean }) {
  const c = useThemeColors();
  const [items, setItems] = useState([
    { text: "Sunscreen", done: true },
    { text: "Power bank", done: true },
    { text: "Rain jacket", done: false },
    { text: "Print the hostel booking", done: false },
  ]);
  const [prio, setPrio] = useState([3, 0]);
  const prioColor = (p: number) => [c.ink3, c.ink2, c.medium, c.high][p]!;

  const idea = (i: number, title: string, body: string, tag: string, tint: string) => (
    <View className="border-line bg-surface rounded-[14px] border p-3.5">
      <Text className="text-ink text-[15px] font-semibold leading-[20px]">{title}</Text>
      <Text className="text-ink-2 mt-1 text-[13px] leading-[19px]">{body}</Text>
      <View className="mt-2.5 flex-row items-center gap-2">
        <View className="rounded-full px-2 py-[2px]" style={{ backgroundColor: `${tint}1F` }}>
          <Text className="text-[12px] font-medium" style={{ color: tint }}>
            {tag}
          </Text>
        </View>
        <Pressable
          onPress={() => setPrio((p) => p.map((v, j) => (j === i ? (v + 1) % PRIORITIES.length : v)))}
          accessibilityRole="button"
          accessibilityLabel={`Priority: ${PRIORITIES[prio[i]!]}. Change`}
          hitSlop={8}
          className="hover:bg-chip active:bg-chip rounded-full px-1.5 py-[2px]"
        >
          <Text className="text-[12px] font-semibold" style={{ color: prioColor(prio[i]!) }}>
            {PRIORITIES[prio[i]!]}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={{ flexDirection: wide ? "row" : "column", gap: 14, alignItems: wide ? "flex-start" : "stretch" }}>
      <Frame style={{ flex: wide ? 1.1 : undefined, padding: 20 }}>
        <Text className="text-ink text-[20px] font-bold tracking-[-0.01em]">Goa — packing list</Text>
        <Text className="text-ink-3 mb-2 mt-0.5 text-[12px]">Personal · edited yesterday</Text>
        {items.map((it, i) => (
          <Pressable
            key={it.text}
            onPress={() => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
            accessibilityRole="checkbox"
            aria-checked={it.done}
            accessibilityLabel={it.text}
            className="hover:bg-chip active:bg-chip -mx-1.5 flex-row items-center gap-2.5 rounded-[6px] px-1.5 py-1"
          >
            <View
              className="h-[16px] w-[16px] items-center justify-center rounded-[4px]"
              style={it.done ? { backgroundColor: c.accent } : { borderWidth: 1.5, borderColor: c.ink3 }}
            >
              {it.done ? <Check size={10} color={c.onAccent} strokeWidth={3} /> : null}
            </View>
            <Text className={`text-[14px] ${it.done ? "text-ink-3" : "text-ink"}`} style={it.done ? { textDecorationLine: "line-through" } : null}>
              {it.text}
            </Text>
          </Pressable>
        ))}
        <Text className="text-ink-2 mt-2 text-[14px] leading-[21px]">Ask Meera if she still has the waterproof bag.</Text>
      </Frame>
      <View style={{ flex: wide ? 1 : undefined, gap: 12, marginTop: wide ? 28 : 0 }}>
        {idea(0, "Case study on the expense app", "Problem, what I tried, what worked, the numbers. Lead the portfolio with it.", "Portfolio", c.info)}
        {idea(1, "A weekend workshop for juniors", "Two hours on shipping your first app. Maybe after exams.", "Someday", c.success)}
      </View>
    </View>
  );
}

/* ── Saved: filter by kind, paste a link to save it ──────────────────────────────────────────── */

type SavedItem =
  | { id: string; kind: "video" | "link"; letter: string; tint: "critical" | "success" | "medium" | "info" | "accent"; domain: string; title: string; tag: string; tagTint: "medium" | "success" | "info" | "accent" }
  | { id: string; kind: "quote"; text: string; by: string; tag: string; tagTint: "success" };

const SAVED: SavedItem[] = [
  { id: "yt", kind: "video", letter: "Y", tint: "critical", domain: "youtube.com", title: "How I plan my week in 20 minutes", tag: "Productivity", tagTint: "medium" },
  { id: "quote", kind: "quote", text: "I build small, fast apps that people actually keep using.", by: "Elevator pitch", tag: "Career", tagTint: "success" },
  { id: "levels", kind: "link", letter: "L", tint: "success", domain: "levels.fyi", title: "Salaries for new grads, Bengaluru", tag: "Career", tagTint: "success" },
  { id: "rui", kind: "link", letter: "R", tint: "medium", domain: "refactoringui.com", title: "Refactoring UI", tag: "Design", tagTint: "info" },
];
const FILTERS: [string, SavedItem["kind"] | null][] = [
  ["All", null],
  ["Links", "link"],
  ["Videos", "video"],
  ["Quotes", "quote"],
];

export function SavedMock() {
  const c = useThemeColors();
  const still = useStill();
  const [items, setItems] = useState(SAVED);
  const [filter, setFilter] = useState<SavedItem["kind"] | null>(null);
  const [draft, setDraft] = useState("");
  const [bad, setBad] = useState(false);

  const save = () => {
    const u = titleFromUrl(draft);
    if (!u) return setBad(true);
    setItems((xs) => [{ id: `n${Date.now()}`, kind: "link", letter: u.domain[0]!.toUpperCase(), tint: "accent", domain: u.domain, title: u.title, tag: "New", tagTint: "accent" }, ...xs]);
    setFilter((f) => (f === "link" || f === null ? f : null));
    setDraft("");
  };

  const shown = items.filter((x) => !filter || x.kind === filter);
  const cols: SavedItem[][] = [[], []];
  shown.forEach((x, i) => cols[i % 2]!.push(x));

  const tagView = (text: string, tint: string) => (
    <View className="mt-2 self-start rounded-full px-2 py-[2px]" style={{ backgroundColor: `${tint}1F` }}>
      <Text className="text-[12px] font-medium" style={{ color: tint }}>
        {text}
      </Text>
    </View>
  );
  const card = (x: SavedItem): ReactNode => (
    <Appear key={x.id} still={still || !x.id.startsWith("n")}>
      <View className="border-line bg-surface rounded-[14px] border p-3.5">
        {x.kind === "quote" ? (
          <>
            <Text className="font-serif text-[30px] leading-[24px]" style={{ color: c.accent }}>
              “
            </Text>
            <Text className="text-ink text-[15px] leading-[22px]">{x.text}</Text>
            <Text className="text-ink-3 mt-1.5 text-[12px]">— {x.by}</Text>
          </>
        ) : (
          <>
            {x.kind === "video" ? (
              <View className="bg-chip mb-2.5 h-[96px] items-center justify-center rounded-[10px]">
                <View className="h-[36px] w-[36px] items-center justify-center rounded-full" style={{ backgroundColor: c.ink }}>
                  <Play size={15} color={c.surface} fill={c.surface} />
                </View>
              </View>
            ) : null}
            <View className="flex-row items-center gap-1.5">
              <View className="h-[16px] w-[16px] items-center justify-center rounded-[4px]" style={{ backgroundColor: `${c[x.tint]}26` }}>
                <Text className="text-[11px] font-bold" style={{ color: c[x.tint] }}>
                  {x.letter}
                </Text>
              </View>
              <Text numberOfLines={1} className="text-ink-3 flex-1 text-[12px]">
                {x.domain}
              </Text>
            </View>
            <Text className="text-ink mt-1 text-[14px] font-semibold leading-[19px]">{x.title}</Text>
          </>
        )}
        {tagView(x.tag, c[x.tagTint])}
      </View>
    </Appear>
  );

  return (
    <View style={{ gap: 12 }}>
      <View className="flex-row flex-wrap gap-1.5">
        {FILTERS.map(([label, kind]) => (
          <Pill key={label} label={label} selected={filter === kind} onPress={() => setFilter(kind)} a11y={`Show ${label.toLowerCase()}`} />
        ))}
      </View>
      <View className={`bg-surface flex-row items-center gap-2 rounded-[14px] border px-3.5 ${bad ? "" : "border-line"}`} style={bad ? { borderColor: c.high } : null}>
        <Bookmark size={14} color={bad ? c.high : c.ink3} />
        <TextInput
          value={draft}
          onChangeText={(v) => {
            setDraft(v);
            setBad(false);
          }}
          onSubmitEditing={save}
          placeholder="Paste a link to save it"
          placeholderTextColor={c.ink3}
          accessibilityLabel="Try saving a link"
          returnKeyType="done"
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          maxLength={300}
          className="text-ink h-[42px] flex-1 text-[16px]"
          style={{ outlineStyle: "none" } as object}
        />
        {draft.trim() ? (
          <Pressable onPress={save} accessibilityRole="button" hitSlop={8} className="hover:bg-chip active:bg-chip rounded-[8px] px-2 py-1">
            <Text className="text-[13px] font-semibold" style={{ color: c.accent }}>
              Save
            </Text>
          </Pressable>
        ) : null}
      </View>
      {bad ? <Text className="-mt-1 text-[12px]" style={{ color: c.high }}>That doesn't look like a link. Try something like nox-app.in</Text> : null}
      <View className="flex-row" style={{ gap: 12 }}>
        {cols.map((col, i) => (
          <View key={i} style={{ flex: 1, gap: 12 }}>
            {col.map(card)}
          </View>
        ))}
      </View>
      {shown.length === 0 ? <Text className="text-ink-3 text-center text-[13px]">Nothing saved here yet.</Text> : null}
    </View>
  );
}

/* ── Spaces: a shared project, tick its tasks off ────────────────────────────────────────────── */

export function SpaceMock() {
  const c = useThemeColors();
  const [tasks, setTasks] = useState([
    { title: "Book train tickets", who: "Aarav", ring: "ink3" as const, done: true },
    { title: "Book the hostel", who: "Meera", ring: "high" as const, done: false },
    { title: "Reply about the trip dates", who: "You", ring: "ink3" as const, done: false },
  ]);
  const doneCount = tasks.filter((t) => t.done).length;
  const people: [string, string][] = [
    ["P", c.info],
    ["A", c.success],
    ["M", c.medium],
  ];
  return (
    <Frame style={{ padding: 20 }}>
      <View className="flex-row items-center gap-3">
        <View className="bg-chip h-[44px] w-[44px] items-center justify-center rounded-[12px]">
          <Plane size={20} color={c.ink2} />
        </View>
        <View className="flex-1">
          <Text className="text-ink text-[17px] font-bold">Goa trip</Text>
          <Text className="text-ink-3 text-[13px]">Four days in March with college friends</Text>
        </View>
        <View className="flex-row" accessibilityLabel="Shared with Priya, Aarav and Meera">
          {people.map(([l, tint], i) => (
            <View
              key={l}
              className="h-[28px] w-[28px] items-center justify-center rounded-full"
              style={{ backgroundColor: tint, marginLeft: i ? -8 : 0, borderWidth: 2, borderColor: c.surface }}
            >
              <Text className="text-[11px] font-bold" style={{ color: "#fff" }}>
                {l}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View className="mt-4 flex-row items-center gap-3">
        <View className="bg-chip h-[5px] flex-1 overflow-hidden rounded-full">
          <View
            className="h-full rounded-full"
            style={[{ width: `${(doneCount / tasks.length) * 100}%`, backgroundColor: c.accent }, { transitionProperty: "width", transitionDuration: "320ms" } as object]}
          />
        </View>
        <Text className="text-ink-3 text-[12px]" style={TAB}>
          {doneCount}/{tasks.length}
        </Text>
      </View>
      <View className="mt-2">
        {tasks.map((t, i) => (
          <View key={t.title}>
            {i > 0 ? <View className="bg-line h-px" /> : null}
            <CheckRow
              title={t.title}
              meta={t.who}
              ring={t.ring === "high" ? c.high : c.ink3}
              done={t.done}
              onToggle={() => setTasks((ts) => ts.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
            />
          </View>
        ))}
      </View>
      <View className="mt-3 flex-row gap-2">
        {["Packing list", "Places to eat", "3 links"].map((t) => (
          <View key={t} className="bg-chip rounded-full px-2.5 py-1">
            <Text className="text-ink-2 text-[12px] font-medium">{t}</Text>
          </View>
        ))}
      </View>
    </Frame>
  );
}
