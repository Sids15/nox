import { useThemeColors } from "@nox/features";
import { ArrowUp, Check, Sparkles } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { dayOfMonth, formatTime12, monthShort, todayKey, weekdayShort } from "@nox/utils";
import { AccessibilityInfo, Animated, Easing, Pressable, Text, TextInput, View } from "react-native";
import { pressScale } from "../menu";
import { sortThought } from "./demo-sort";

/**
 * Working pictures of Nox for the landing page, drawn in code from the app's own tokens so they stay
 * sharp, follow the theme and never go stale as screenshots would. All content is made-up demo data;
 * everything happens in the page and nothing is saved. The feature demos live in feature-demos.tsx.
 */

export const EASE = Easing.bezier(0.23, 1, 0.32, 1);
export const TAB = { fontVariant: ["tabular-nums" as const] };

/** The app's surface: a rounded sheet of paper lifted off the page. */
export function Frame({ children, style }: { children: ReactNode; style?: object }) {
  return (
    <View
      className="border-line bg-surface overflow-hidden rounded-[20px] border"
      style={[{ shadowColor: "#1B2131", shadowOpacity: 0.1, shadowRadius: 40, shadowOffset: { width: 0, height: 18 } }, style]}
    >
      {children}
    </View>
  );
}

export function Ring({ color, done }: { color: string; done?: boolean }) {
  const c = useThemeColors();
  return done ? (
    <View className="h-[18px] w-[18px] items-center justify-center rounded-full" style={{ backgroundColor: c.accent }}>
      <Check size={11} color={c.onAccent} strokeWidth={3} />
    </View>
  ) : (
    <View className="h-[18px] w-[18px] rounded-full" style={{ borderWidth: 2, borderColor: color }} />
  );
}

export function TaskRow({ title, meta, ring, done, chip }: { title: string; meta?: string; ring: string; done?: boolean; chip?: string }) {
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

export function Bubble({ from, children }: { from: "me" | "nox"; children: ReactNode }) {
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
export function Filed({ text, where, onUndo }: { text: string; where: string; onUndo?: () => void }) {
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
export function Appear({ children, still }: { children: ReactNode; still: boolean }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (!still) Animated.timing(v, { toValue: 1, duration: 360, easing: EASE, useNativeDriver: true }).start();
  }, [v, still]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>{children}</Animated.View>;
}

/**
 * The hero, and it works: tick tasks off, or type anything into the brain dump and watch it filed —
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
            <Text className="text-[11px] font-bold tracking-[0.06em]" style={{ color: c.onAccent }}>
              {monthShort(today)}
            </Text>
          </View>
          <Text className="text-ink py-[2px] text-center text-[20px] font-bold" style={TAB}>
            {dayOfMonth(today)}
          </Text>
        </View>
        <View>
          <Text className="text-ink text-[24px] font-bold leading-[30px] tracking-[-0.02em]">Today</Text>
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
        <Text className="text-ink text-[14px] font-semibold">Brain dump</Text>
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
          accessibilityLabel="Try the brain dump: type a task, idea, note or link"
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

/** True when the visitor asked for reduced motion: demos then change state without moving. */
export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);
  return still;
}

/** A tappable pill: filters, view switches and suggestions. */
export function Pill({ label, selected, onPress, a11y }: { label: string; selected?: boolean; onPress: () => void; a11y?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-pressed={selected}
      accessibilityLabel={a11y ?? label}
      style={pressScale}
      className={`rounded-full border px-2.5 py-1 ${selected ? "border-ink bg-ink" : "border-line hover:bg-chip active:bg-chip"}`}
    >
      <Text className={`text-[12px] font-medium ${selected ? "text-bg" : "text-ink-2"}`}>{label}</Text>
    </Pressable>
  );
}

/** A task row you can tick off. */
export function CheckRow({ title, meta, ring, done, chip, onToggle }: { title: string; meta?: string; ring: string; done?: boolean; chip?: string; onToggle: () => void }) {
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" aria-checked={!!done} accessibilityLabel={title} className="hover:bg-chip active:bg-chip -mx-2 rounded-[10px] px-2">
      <TaskRow title={title} meta={meta} ring={ring} done={done} chip={chip} />
    </Pressable>
  );
}
