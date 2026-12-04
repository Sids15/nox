import { useThemeColors } from "@nox/features";
import { ArrowUp, Bookmark, Check, Play, Plane, Sparkles } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Text, View } from "react-native";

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

/** The small calendar leaf from the Tasks title: a vermilion month band over the day. */
function Leaf() {
  const c = useThemeColors();
  return (
    <View className="border-line bg-elev w-[44px] overflow-hidden rounded-[10px] border">
      <View className="items-center py-[2px]" style={{ backgroundColor: c.accent }}>
        <Text className="text-[10px] font-bold tracking-[0.06em]" style={{ color: c.onAccent }}>
          DEC
        </Text>
      </View>
      <Text className="text-ink py-[2px] text-center text-[21px] font-bold" style={TAB}>
        4
      </Text>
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
function Filed({ text, where }: { text: string; where: string }) {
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
        <Text className="text-ink-3 text-[12px] font-semibold">Undo</Text>
      </View>
    </View>
  );
}

const SPOKEN = "remind me to call mum at 6 pm";

/**
 * The hero: the Today page beside Talk to Nox. Once, on arrival, a sentence types itself into the
 * box, is sent, and lands in Today as a task with its time filled in: the whole product in one move.
 * Reduced motion shows the finished state straight away.
 */
export function HeroMock({ wide }: { wide: boolean }) {
  const c = useThemeColors();
  const [typed, setTyped] = useState(0);
  const [sent, setSent] = useState(false);
  const landed = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => {
      setTyped(SPOKEN.length);
      setSent(true);
    };
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive) return;
        if (still) {
          finish();
          landed.setValue(1);
          return;
        }
        for (let i = 1; i <= SPOKEN.length; i++) timers.push(setTimeout(() => setTyped(i), 1100 + i * 42));
        timers.push(
          setTimeout(() => {
            finish();
            Animated.timing(landed, { toValue: 1, duration: 420, delay: 380, easing: EASE, useNativeDriver: true }).start();
          }, 1100 + SPOKEN.length * 42 + 450),
        );
      });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [landed]);

  const arrive = {
    opacity: landed,
    transform: [{ translateY: landed.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
  };

  const today = (
    <View style={{ flex: wide ? 1.35 : undefined, padding: wide ? 28 : 18 }}>
      <View className="flex-row items-center gap-3">
        <Leaf />
        <View>
          <Text className="text-ink text-[26px] font-bold leading-[30px] tracking-[-0.02em]">Today</Text>
          <Text className="text-ink-3 text-[13px]" style={TAB}>
            Fri · 1 of {sent ? 5 : 4} done
          </Text>
        </View>
      </View>
      <View className="mt-4">
        <TaskRow title="Morning run" meta="7:00 AM" ring={c.ink3} done />
        <View className="bg-line h-px" />
        <TaskRow title="Team stand-up" meta="9:30 AM" ring={c.medium} />
        <View className="bg-line h-px" />
        <TaskRow title="Submit the internship application" meta="2:00 PM" ring={c.high} />
        <View className="bg-line h-px" />
        <Animated.View style={sent ? arrive : { opacity: 0, height: 0, overflow: "hidden" }}>
          <View className="-mx-2 rounded-[10px] px-2" style={{ backgroundColor: `${c.accent}12` }}>
            <TaskRow title="Call mum" meta="6:00 PM" ring={c.accent} />
          </View>
          <View className="bg-line h-px" />
        </Animated.View>
        <TaskRow title="Reply to Priya about the trip dates" ring={c.ink3} chip="Goa trip" />
      </View>
    </View>
  );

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
      {wide ? (
        <>
          <Bubble from="me">idea: a packing checklist for Goa</Bubble>
          <Bubble from="nox">
            <Filed text="Saved it as an idea." where="Ideas" />
          </Bubble>
        </>
      ) : null}
      {sent ? (
        <Animated.View style={[{ gap: 10 }, arrive]}>
          <Bubble from="me">{SPOKEN}</Bubble>
          <Bubble from="nox">
            <Filed text="Added for today at 6:00 PM." where="Tasks" />
          </Bubble>
        </Animated.View>
      ) : null}
      <View className="border-line bg-surface mt-1 flex-row items-center gap-2 rounded-full border py-1.5 pl-4 pr-1.5">
        <Text numberOfLines={1} className={`flex-1 text-[14px] ${sent || typed === 0 ? "text-ink-3" : "text-ink"}`}>
          {sent || typed === 0 ? "Say or type anything…" : SPOKEN.slice(0, typed)}
          {!sent && typed > 0 ? <Text style={{ color: c.accent }}>|</Text> : null}
        </Text>
        <View className="h-[30px] w-[30px] items-center justify-center rounded-full" style={{ backgroundColor: c.accent, opacity: typed > 0 && !sent ? 1 : 0.45 }}>
          <ArrowUp size={16} color={c.onAccent} strokeWidth={2.6} />
        </View>
      </View>
    </View>
  );

  return (
    <Frame style={{ flexDirection: wide ? "row" : "column", minHeight: wide ? 400 : undefined }}>
      {today}
      {talk}
    </Frame>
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
