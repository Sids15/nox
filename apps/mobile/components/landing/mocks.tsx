import { useThemeColors } from "@nox/features";
import { ArrowUp, Bookmark, Check, Play, Plane, Sparkles } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { dayOfMonth, formatTime12, monthShort, todayKey, weekdayShort } from "@nox/utils";
import { AccessibilityInfo, Animated, Easing, Pressable, Text, TextInput, View } from "react-native";
import { pressScale } from "../menu";
import { sortThought } from "./demo-sort";

/**
 * Pictures of Nox for the landing page, drawn in code from the app's own tokens so they stay sharp,
 * follow the theme and never go stale as images would. All content is made-up demo data, and every
 * mock is hidden from screen readers: the copy beside it says the same thing in words.
 */

const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const TAB = { fontVariant: ["tabular-nums" as const] };

/** Hidden from assistive tech: a mock is a picture, its section's copy is the content. */
function Picture({ children, className, style }: { children: ReactNode; className?: string; style?: object }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className={className} style={style}>
      {children}
    </View>
  );
}

/** The app's surface: a rounded sheet of paper lifted off the page. */
export function Frame({ children, style }: { children: ReactNode; style?: object }) {
  return (
    <Picture
      className="border-line bg-surface overflow-hidden rounded-[20px] border"
      style={[{ shadowColor: "#1B2131", shadowOpacity: 0.1, shadowRadius: 40, shadowOffset: { width: 0, height: 18 } }, style]}
    >
      {children}
    </Picture>
  );
}

function Ring({ color, done }: { color: string; done?: boolean }) {
  const c = useThemeColors();
  return done ? (
    <View className="h-[18px] w-[18px] items-center justify-center rounded-full" style={{ backgroundColor: c.accent }}>
      <Check size={11} color={c.onAccent} strokeWidth={3} />
    </View>
  ) : (
    <View className="h-[18px] w-[18px] rounded-full" style={{ borderWidth: 2, borderColor: color }} />
  );
}

function TaskRow({ title, meta, ring, done, chip }: { title: string; meta?: string; ring: string; done?: boolean; chip?: string }) {
  const c = useThemeColors();
  return (
    <View className="flex-row items-center gap-3 py-[11px]">
      <Ring color={ring} done={done} />
      <Text numberOfLines={1} className={`flex-1 text-[15px] ${done ? "text-ink-3" : "text-ink"}`} style={done ? { textDecorationLine: "line-through" } : null}>
        {title}
      </Text>
      {chip ? (
        <View className="bg-chip rounded-full px-2 py-[2px]">
          <Text className="text-ink-2 text-[12px] font-medium">{chip}</Text>
        </View>
      ) : null}
      {meta ? (
        <Text className="text-[13px]" style={[TAB, { color: c.ink3 }]}>
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

function Bubble({ from, children }: { from: "me" | "nox"; children: ReactNode }) {
  const c = useThemeColors();
  const me = from === "me";
  return (
    <View
      className={`max-w-[88%] rounded-[16px] px-3.5 py-2.5 ${me ? "self-end" : "bg-chip self-start"}`}
      style={me ? { backgroundColor: c.accent, borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }}
    >
      {typeof children === "string" ? (
        <Text className="text-[14px] leading-[20px]" style={{ color: me ? c.onAccent : c.ink }}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

/** Nox's reply after it filed something: what it did, where it went, and a way back. */
function Filed({ text, where, onUndo }: { text: string; where: string; onUndo?: () => void }) {
  const c = useThemeColors();
  return (
    <View className="gap-1.5">
      <Text className="text-ink text-[14px] leading-[20px]">{text}</Text>
      <View className="flex-row items-center gap-2">
        <View className="flex-row items-center gap-1 rounded-full px-2 py-[2px]" style={{ backgroundColor: `${c.success}1F` }}>
          <Check size={11} color={c.success} strokeWidth={3} />
          <Text className="text-[12px] font-semibold" style={{ color: c.success }}>
            {where}
          </Text>
        </View>
        {onUndo ? (
          <Pressable onPress={onUndo} accessibilityRole="button" hitSlop={8} className="rounded-[6px] px-1">
            <Text className="text-ink-2 hover:text-ink text-[12px] font-semibold underline">Undo</Text>
          </Pressable>
        ) : (
          <Text className="text-ink-3 text-[12px] font-semibold">Undo</Text>
        )}
      </View>
    </View>
  );
}

type DemoTask = { id: number; title: string; time: string | null; ring: "ink3" | "medium" | "high" | "accent"; done?: boolean; chip?: string; fresh?: boolean };
type DemoMsg =
  | { id: number; from: "me"; text: string }
  | { id: number; from: "nox"; text: string; where?: string; taskId?: number; undone?: boolean };

const START_TASKS: DemoTask[] = [
  { id: 1, title: "Morning run", time: "07:00", ring: "ink3", done: true },
  { id: 2, title: "Team stand-up", time: "09:30", ring: "medium" },
  { id: 3, title: "Submit the internship application", time: "14:00", ring: "high" },
  { id: 4, title: "Reply to Priya about the trip dates", time: null, ring: "ink3", chip: "Goa trip" },
];
const START_MSGS: DemoMsg[] = [
  { id: 1, from: "me", text: "idea: a packing checklist for Goa" },
  { id: 2, from: "nox", text: "Saved it as an idea.", where: "Ideas" },
];
const WHERE: Record<string, string> = { task: "Tasks", idea: "Ideas", note: "Notes", link: "Saved" };
const SPOKEN = "remind me to call mum at 6 pm";
const TRY = ["pay rent on friday 9am", "idea: a podcast about first jobs", "note this: wifi password is on the fridge"];

/** Timed tasks in time order, then the ones for any time. */
const byTime = (a: DemoTask, b: DemoTask) => (a.time ?? "99") .localeCompare(b.time ?? "99");

/** Fades and lifts in once when it first appears; still under reduced motion. */
function Appear({ children, still }: { children: ReactNode; still: boolean }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (!still) Animated.timing(v, { toValue: 1, duration: 360, easing: EASE, useNativeDriver: true }).start();
  }, [v, still]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>{children}</Animated.View>;
}

/**
 * The hero, and it works: tick tasks off, or type anything into Talk to Nox and watch it filed —
 * a task lands in Today with its time, ideas, notes and links go to their place, with Undo. Sorting
 * happens in the page (demo-sort.ts); nothing is saved or sent. On arrival a sentence types itself
 * once to show the idea; the moment the visitor touches the box, it stops and hands over.
 */
export function HeroMock({ wide }: { wide: boolean }) {
  const c = useThemeColors();
  const today = useMemo(() => todayKey(), []);
  const [tasks, setTasks] = useState(START_TASKS);
  const [msgs, setMsgs] = useState(START_MSGS);
  const [draft, setDraft] = useState("");
  const [auto, setAuto] = useState(true);
  const [still, setStill] = useState(false);
  const nextId = useRef(100);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const input = useRef<TextInput>(null);

  const stopAuto = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (auto) setDraft("");
    setAuto(false);
  };

  const send = (raw: string) => {
    const sorted = sortThought(raw, today);
    if (!sorted) return;
    const me: DemoMsg = { id: nextId.current++, from: "me", text: raw.trim() };
    let taskId: number | undefined;
    if (sorted.kind === "task" && sorted.date === today) {
      taskId = nextId.current++;
      const ring = sorted.priority === "high" ? "high" : sorted.priority === "medium" ? "medium" : "accent";
      const t: DemoTask = { id: taskId, title: sorted.title, time: sorted.time, ring, fresh: true };
      setTasks((ts) => [...ts.map((x) => ({ ...x, fresh: false })), t].sort(byTime));
    }
    const reply: DemoMsg = { id: nextId.current++, from: "nox", text: sorted.reply, where: WHERE[sorted.kind], taskId };
    setMsgs((ms) => [...ms, me, reply].slice(-4));
    setDraft("");
  };

  const undo = (m: Extract<DemoMsg, { from: "nox" }>) => {
    if (m.taskId) setTasks((ts) => ts.filter((t) => t.id !== m.taskId));
    setMsgs((ms) => ms.map((x) => (x.id === m.id ? { ...x, undone: true } : x)));
  };

  // The one authored moment: type the example, send it. Reduced motion: just the finished result.
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        setStill(reduce);
        if (reduce) {
          setAuto(false);
          send(SPOKEN);
          return;
        }
        for (let i = 1; i <= SPOKEN.length; i++) timers.current.push(setTimeout(() => setDraft(SPOKEN.slice(0, i)), 1100 + i * 42));
        timers.current.push(
          setTimeout(() => {
            setAuto(false);
            send(SPOKEN);
          }, 1100 + SPOKEN.length * 42 + 450),
        );
      });
    return () => {
      alive = false;
      timers.current.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on arrival
  }, []);

  const doneCount = tasks.filter((t) => t.done).length;
  const ringColor = (r: DemoTask["ring"]) => (r === "ink3" ? c.ink3 : c[r]);

  const todayCol = (
    <View style={{ flex: wide ? 1.35 : undefined, padding: wide ? 28 : 18 }}>
      <View className="flex-row items-center gap-3">
        <View className="border-line bg-elev w-[44px] overflow-hidden rounded-[10px] border" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View className="items-center py-[2px]" style={{ backgroundColor: c.accent }}>
            <Text className="text-[10px] font-bold tracking-[0.06em]" style={{ color: c.onAccent }}>
              {monthShort(today)}
            </Text>
          </View>
          <Text className="text-ink py-[2px] text-center text-[21px] font-bold" style={TAB}>
            {dayOfMonth(today)}
          </Text>
        </View>
        <View>
          <Text className="text-ink text-[26px] font-bold leading-[30px] tracking-[-0.02em]">Today</Text>
          <Text className="text-ink-3 text-[13px]" style={TAB}>
            {weekdayShort(today).charAt(0) + weekdayShort(today).slice(1).toLowerCase()} · {doneCount} of {tasks.length} done
          </Text>
        </View>
      </View>
      <View className="mt-4">
        {tasks.map((t, i) => (
          <Appear key={t.id} still={still || !t.fresh}>
            {i > 0 ? <View className="bg-line h-px" /> : null}
            <Pressable
              onPress={() => setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              accessibilityRole="checkbox"
              aria-checked={!!t.done}
              accessibilityLabel={t.title}
              className="hover:bg-chip active:bg-chip -mx-2 rounded-[10px] px-2"
              style={t.fresh ? { backgroundColor: `${c.accent}12` } : null}
            >
              <TaskRow title={t.title} meta={formatTime12(t.time) ?? undefined} ring={ringColor(t.ring)} done={t.done} chip={t.chip} />
            </Pressable>
          </Appear>
        ))}
      </View>
    </View>
  );

  const canSend = draft.trim().length > 0;
  const talk = (
    <View
      className="bg-bg"
      style={[
        { flex: wide ? 1 : undefined, padding: wide ? 22 : 16, gap: 10, justifyContent: "flex-end" },
        wide ? { borderLeftWidth: 1, borderLeftColor: c.line } : { borderTopWidth: 1, borderTopColor: c.line },
      ]}
    >
      <View className="mb-auto flex-row items-center gap-2 pb-2">
        <Sparkles size={16} color={c.accent} strokeWidth={2.2} />
        <Text className="text-ink text-[14px] font-semibold">Talk to Nox</Text>
      </View>
      {msgs.slice(wide ? -4 : -2).map((m) => (
        <Appear key={m.id} still={still || m.id < 100}>
          {m.from === "me" ? (
            <Bubble from="me">{m.text}</Bubble>
          ) : (
            <Bubble from="nox">
              {m.undone ? (
                <Text className="text-ink-3 text-[14px] leading-[20px]">Undone.</Text>
              ) : m.where ? (
                <Filed text={m.text} where={m.where} onUndo={() => undo(m)} />
              ) : (
                <Text className="text-ink text-[14px] leading-[20px]">{m.text}</Text>
              )}
            </Bubble>
          )}
        </Appear>
      ))}
      <View className="mt-1 flex-row flex-wrap gap-1.5">
        {TRY.map((t) => (
          <Pressable
            key={t}
            onPress={() => {
              stopAuto();
              setDraft(t);
              input.current?.focus();
            }}
            className="border-line hover:bg-chip active:bg-chip rounded-full border px-2.5 py-1"
          >
            <Text className="text-ink-2 text-[12px]">{t}</Text>
          </Pressable>
        ))}
      </View>
      <View className="border-line bg-surface flex-row items-center gap-2 rounded-full border py-1 pl-4 pr-1.5">
        <TextInput
          ref={input}
          value={draft}
          onChangeText={(v) => {
            if (auto) stopAuto();
            setDraft(v);
          }}
          onFocus={() => auto && stopAuto()}
          onSubmitEditing={() => send(draft)}
          placeholder="Say or type anything…"
          placeholderTextColor={c.ink3}
          accessibilityLabel="Try Talk to Nox: type a task, idea, note or link"
          returnKeyType="send"
          maxLength={140}
          className="text-ink h-[36px] flex-1 text-[16px]"
          style={{ outlineStyle: "none" } as object}
        />
        <Pressable
          onPress={() => send(draft)}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={pressScale}
          className="h-[32px] w-[32px] items-center justify-center rounded-full"
        >
          <View className="h-[32px] w-[32px] items-center justify-center rounded-full" style={{ backgroundColor: c.accent, opacity: canSend ? 1 : 0.45 }}>
            <ArrowUp size={16} color={c.onAccent} strokeWidth={2.6} />
          </View>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View>
      <View
        className="border-line bg-surface overflow-hidden rounded-[20px] border"
        style={{ flexDirection: wide ? "row" : "column", minHeight: wide ? 470 : undefined, shadowColor: "#1B2131", shadowOpacity: 0.1, shadowRadius: 40, shadowOffset: { width: 0, height: 18 } }}
      >
        {todayCol}
        {talk}
      </View>
      <Text className="text-ink-3 mt-3 text-center text-[13px]">Try it: tick a task, or type anything. Nothing here is saved.</Text>
    </View>
  );
}

/** Talk to Nox answering a question from your own things, with where the answer came from. */
export function AskMock() {
  return (
    <Frame style={{ padding: 22, gap: 10 }}>
      <Bubble from="me">when is the Goa trip again?</Bubble>
      <Bubble from="nox">
        <View className="gap-1.5">
          <Text className="text-ink text-[14px] leading-[20px]">12 to 15 March, with Priya, Aarav and Meera. Two things are still open: book the hostel, and reply about the dates.</Text>
          <Text className="text-ink-3 text-[12px] font-medium">From your Goa trip space</Text>
        </View>
      </Bubble>
      <Bubble from="me">note this: hostel near Anjuna, ₹900 a night</Bubble>
      <Bubble from="nox">
        <Filed text="Added to the Goa trip notes." where="Notes" />
      </Bubble>
    </Frame>
  );
}

const HOURS = ["9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM"];
const ROW = 54;

/** A day on the calendar: timed tasks as blocks, and Google Calendar's events as plain busy time. */
export function CalendarMock() {
  const c = useThemeColors();
  const block = (top: number, h: number, bg: string, edge: string, title: string, time: string) => (
    <View
      className="absolute justify-center rounded-[8px] px-2.5"
      style={{ top: top * ROW + 4, height: h * ROW - 6, left: 0, right: 0, backgroundColor: bg, borderLeftWidth: 1, borderLeftColor: edge }}
    >
      <Text numberOfLines={1} className="text-ink text-[13px] font-semibold leading-[17px]">
        {title}
      </Text>
      <Text className="text-ink-2 text-[12px] leading-[16px]" style={TAB}>
        {time}
      </Text>
    </View>
  );
  return (
    <Frame style={{ padding: 20 }}>
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-ink text-[15px] font-semibold">Friday, 4 December</Text>
        <View className="bg-chip flex-row rounded-[8px] p-[2px]">
          <View className="bg-surface rounded-[6px] px-2.5 py-[3px]">
            <Text className="text-ink text-[12px] font-semibold">Day</Text>
          </View>
          <View className="px-2.5 py-[3px]">
            <Text className="text-ink-3 text-[12px] font-semibold">3 days</Text>
          </View>
        </View>
      </View>
      <View className="flex-row">
        <View style={{ width: 52, height: HOURS.length * ROW }}>
          {HOURS.map((h, i) => (
            <Text key={h} className="text-ink-3 absolute left-0 text-[11px] leading-[14px]" style={[TAB, { top: i * ROW - 7 }]}>
              {h}
            </Text>
          ))}
        </View>
        <View className="flex-1" style={{ height: HOURS.length * ROW }}>
          {HOURS.map((h, i) => (
            <View key={h} className="bg-line absolute left-0 right-0 h-px" style={{ top: i * ROW }} />
          ))}
          {block(0.5, 1, `${c.medium}1F`, c.medium, "Team stand-up", "9:30 – 10:30 AM")}
          {block(2, 1.5, c.chip, c.ink3, "Busy", "Google Calendar")}
          {block(5, 1, `${c.accent}1A`, c.accent, "Submit the internship application", "2:00 PM")}
          <View className="absolute left-0 right-0 flex-row items-center" style={{ top: 3.6 * ROW }}>
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: c.accent, marginLeft: -4 }} />
            <View className="h-[1.5px] flex-1" style={{ backgroundColor: c.accent }} />
          </View>
        </View>
      </View>
    </Frame>
  );
}

/** A note with a checklist beside two ideas, one still rough and one ready to act on. */
export function NotesMock({ wide }: { wide: boolean }) {
  const c = useThemeColors();
  const item = (text: string, done?: boolean) => (
    <View className="flex-row items-center gap-2.5 py-1">
      <View
        className="h-[16px] w-[16px] items-center justify-center rounded-[4px]"
        style={done ? { backgroundColor: c.accent } : { borderWidth: 1.5, borderColor: c.ink3 }}
      >
        {done ? <Check size={10} color={c.onAccent} strokeWidth={3} /> : null}
      </View>
      <Text className={`text-[14px] ${done ? "text-ink-3" : "text-ink"}`} style={done ? { textDecorationLine: "line-through" } : null}>
        {text}
      </Text>
    </View>
  );
  const idea = (title: string, body: string, tag: string, tint: string, prio?: string) => (
    <View className="border-line bg-surface rounded-[14px] border p-3.5">
      <Text className="text-ink text-[15px] font-semibold leading-[20px]">{title}</Text>
      <Text className="text-ink-2 mt-1 text-[13px] leading-[19px]">{body}</Text>
      <View className="mt-2.5 flex-row items-center gap-2">
        <View className="rounded-full px-2 py-[2px]" style={{ backgroundColor: `${tint}1F` }}>
          <Text className="text-[12px] font-medium" style={{ color: tint }}>
            {tag}
          </Text>
        </View>
        {prio ? (
          <Text className="text-[12px] font-semibold" style={{ color: c.high }}>
            {prio}
          </Text>
        ) : null}
      </View>
    </View>
  );
  return (
    <Picture style={{ flexDirection: wide ? "row" : "column", gap: 14, alignItems: wide ? "flex-start" : "stretch" }}>
      <Frame style={{ flex: wide ? 1.1 : undefined, padding: 20 }}>
        <Text className="text-ink text-[19px] font-bold tracking-[-0.01em]">Goa — packing list</Text>
        <Text className="text-ink-3 mb-2 mt-0.5 text-[12px]">Personal · edited yesterday</Text>
        {item("Sunscreen", true)}
        {item("Power bank", true)}
        {item("Rain jacket")}
        {item("Print the hostel booking")}
        <Text className="text-ink-2 mt-2 text-[14px] leading-[21px]">Ask Meera if she still has the waterproof bag.</Text>
      </Frame>
      <View style={{ flex: wide ? 1 : undefined, gap: 12, marginTop: wide ? 28 : 0 }}>
        {idea("Case study on the expense app", "Problem, what I tried, what worked, the numbers. Lead the portfolio with it.", "Portfolio", c.info, "High")}
        {idea("A weekend workshop for juniors", "Two hours on shipping your first app. Maybe after exams.", "Someday", c.success)}
      </View>
    </Picture>
  );
}

/** Saved links, a video and a quote, each with its source and tag, in the app's masonry. */
export function SavedMock() {
  const c = useThemeColors();
  const source = (letter: string, tint: string, domain: string) => (
    <View className="flex-row items-center gap-1.5">
      <View className="h-[16px] w-[16px] items-center justify-center rounded-[4px]" style={{ backgroundColor: `${tint}26` }}>
        <Text className="text-[10px] font-bold" style={{ color: tint }}>
          {letter}
        </Text>
      </View>
      <Text className="text-ink-3 text-[12px]">{domain}</Text>
    </View>
  );
  const tag = (text: string, tint: string) => (
    <View className="mt-2 self-start rounded-full px-2 py-[2px]" style={{ backgroundColor: `${tint}1F` }}>
      <Text className="text-[12px] font-medium" style={{ color: tint }}>
        {text}
      </Text>
    </View>
  );
  const card = (children: ReactNode) => <View className="border-line bg-surface rounded-[14px] border p-3.5">{children}</View>;
  return (
    <Picture style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1, gap: 12 }}>
        {card(
          <>
            <View className="bg-chip mb-2.5 h-[96px] items-center justify-center rounded-[10px]">
              <View className="h-[36px] w-[36px] items-center justify-center rounded-full" style={{ backgroundColor: c.ink }}>
                <Play size={15} color={c.surface} fill={c.surface} />
              </View>
            </View>
            {source("Y", c.critical, "youtube.com")}
            <Text className="text-ink mt-1 text-[14px] font-semibold leading-[19px]">How I plan my week in 20 minutes</Text>
            {tag("Productivity", c.medium)}
          </>,
        )}
        {card(
          <>
            {source("L", c.success, "levels.fyi")}
            <Text className="text-ink mt-1 text-[14px] font-semibold leading-[19px]">Salaries for new grads, Bengaluru</Text>
            {tag("Career", c.success)}
          </>,
        )}
      </View>
      <View style={{ flex: 1, gap: 12 }}>
        {card(
          <>
            <Text className="font-serif text-[28px] leading-[24px]" style={{ color: c.accent }}>
              “
            </Text>
            <Text className="text-ink text-[15px] leading-[22px]">I build small, fast apps that people actually keep using.</Text>
            <Text className="text-ink-3 mt-1.5 text-[12px]">— Elevator pitch</Text>
            {tag("Career", c.success)}
          </>,
        )}
        {card(
          <>
            {source("R", c.medium, "refactoringui.com")}
            <Text className="text-ink mt-1 text-[14px] font-semibold leading-[19px]">Refactoring UI</Text>
            {tag("Design", c.info)}
          </>,
        )}
        <View className="border-line flex-row items-center gap-2 rounded-[14px] border border-dashed px-3.5 py-3">
          <Bookmark size={14} color={c.ink3} />
          <Text className="text-ink-3 text-[13px]">Paste a link to save it</Text>
        </View>
      </View>
    </Picture>
  );
}

/** A shared space: what it's for, the people in it, and its open tasks. */
export function SpaceMock() {
  const c = useThemeColors();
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
          <Text className="text-ink text-[18px] font-bold">Goa trip</Text>
          <Text className="text-ink-3 text-[13px]">Four days in March with college friends</Text>
        </View>
        <View className="flex-row">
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
          <View className="h-full rounded-full" style={{ width: "40%", backgroundColor: c.accent }} />
        </View>
        <Text className="text-ink-3 text-[12px]" style={TAB}>
          2/5
        </Text>
      </View>
      <View className="mt-2">
        <TaskRow title="Book train tickets" ring={c.ink3} done meta="Aarav" />
        <View className="bg-line h-px" />
        <TaskRow title="Book the hostel" ring={c.high} meta="Meera" />
        <View className="bg-line h-px" />
        <TaskRow title="Reply about the trip dates" ring={c.ink3} meta="You" />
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
