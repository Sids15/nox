import { openExternal } from "../../lib/open-external";
import { ShareRepository } from "@nox/api";
import { useThemeColors } from "@nox/features";
import type { SharedView } from "@nox/types";
import { useLocalSearchParams } from "expo-router";
import { ArrowUpRight, CheckCircle2, ChevronDown, Circle, FileText, Lightbulb, Link2, LinkIcon } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pressScale, TABULAR } from "../../components/menu";
import { webBase } from "../../lib/web-base";
import { SpaceMark } from "../../components/brain/space-mark";

/** How often an open page re-checks that the link still works (so "Stop sharing" takes effect). */
const RECHECK_MS = 30_000;
/** Where abuse reports go. */
const REPORT_TO = "hello@nox-app.in";

const longDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const STATUS: Record<string, string> = { raw: "Raw idea", exploring: "Exploring", validating: "Validating", complete: "Complete", dropped: "Dropped" };

/**
 * A shared note, idea or space, read-only and public (no sign-in). It shows exactly what the `share`
 * function returns — text only — and checks again every 30 seconds and whenever the tab comes back
 * into view, so a link that was turned off disappears even from a page that's already open.
 */
export default function SharedPage() {
  const c = useThemeColors();
  const { token } = useLocalSearchParams<{ token: string }>();
  const [view, setView] = useState<SharedView | null | undefined>(undefined);

  const load = useCallback(() => {
    const t = typeof token === "string" ? token : "";
    ShareRepository.open(t)
      .then(setView)
      .catch(() => setView((v) => (v === undefined ? null : v)));
  }, [token]);

  useEffect(() => {
    load();
    const id = setInterval(load, RECHECK_MS);
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") load();
    };
    if (Platform.OS === "web" && typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      if (Platform.OS === "web" && typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = view ? `${view.kind === "space" ? view.name : view.title} · Nox` : "Nox";
  }, [view]);

  const home = webBase() ?? "/";

  return (
    <SafeAreaView className="bg-bg flex-1">
      <ScrollView contentContainerStyle={{ paddingBottom: 72 }}>
        {/* Top bar: the brand on the left, what this is on the right. */}
        <View className="border-line border-b">
          <View className="px-screen h-[56px] flex-row items-center" style={{ maxWidth: 760, width: "100%", alignSelf: "center" }}>
            <Pressable onPress={() => void Linking.openURL(home)} accessibilityRole="link" accessibilityLabel="Nox">
              <Text className="text-ink font-serif text-[20px] font-bold tracking-[-0.01em]">Nox</Text>
            </Pressable>
            <View className="flex-1" />
            <View className="bg-chip rounded-pill flex-row items-center gap-1.5 px-2.5 py-1">
              <LinkIcon size={12} color={c.ink3} strokeWidth={2.2} />
              <Text className="text-ink-3 text-[12px] font-medium">Shared · view only</Text>
            </View>
          </View>
        </View>

        <View className="px-screen pt-10" style={{ maxWidth: 760, width: "100%", alignSelf: "center" }}>
          {view === undefined ? (
            <View className="items-center py-24">
              <ActivityIndicator color={c.accent} />
            </View>
          ) : view === null ? (
            <Gone />
          ) : view.kind === "space" ? (
            <SpaceView view={view} />
          ) : view.kind === "task" ? (
            <PromiseView view={view} />
          ) : (
            <PageView view={view} />
          )}

          {view ? <Footer home={home} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Gone() {
  const c = useThemeColors();
  return (
    <View className="items-center py-20">
      <View className="bg-chip h-14 w-14 items-center justify-center rounded-full">
        <Link2 size={24} color={c.ink3} strokeWidth={2} />
      </View>
      <Text className="text-ink mt-5 text-center text-[24px] font-semibold">This link doesn't work</Text>
      <Text className="text-ink-3 mt-2 max-w-[360px] text-center text-[15px] leading-[22px]">The person who shared it may have turned it off, or the page was removed.</Text>
    </View>
  );
}

/** A note or an idea: a calm reading page. */
function PageView({ view }: { view: Extract<SharedView, { kind: "note" | "idea" }> }) {
  const c = useThemeColors();
  const Icon = view.kind === "idea" ? Lightbulb : FileText;
  return (
    <View>
      <View className="flex-row flex-wrap items-center gap-2">
        <View className="flex-row items-center gap-1.5">
          <Icon size={14} color={c.ink3} strokeWidth={2} />
          <Text className="text-ink-3 text-[13px] font-medium">{view.kind === "idea" ? "Idea" : "Note"}</Text>
        </View>
        {view.status ? (
          <View className="bg-accent/[0.1] rounded-pill px-2 py-0.5">
            <Text className="text-accent text-[12px] font-semibold">{STATUS[view.status] ?? view.status}</Text>
          </View>
        ) : null}
        {view.updated_at ? (
          <Text style={TABULAR} className="text-ink-3 text-[13px]">
            · Updated {longDay(view.updated_at)}
          </Text>
        ) : null}
      </View>

      <Text selectable className="text-ink mt-3 font-serif text-[32px] font-bold leading-[40px] tracking-[-0.015em]">
        {view.title}
      </Text>
      {view.description ? (
        <Text selectable className="text-ink-2 mt-4 text-[17px] leading-[28px]">
          {view.description}
        </Text>
      ) : null}

      <View className="bg-line my-8 h-px" />

      <View className="gap-4">
        {view.blocks.length === 0 && !view.description ? <Text className="text-ink-3 text-[15px]">Nothing written here yet.</Text> : null}
        {view.blocks.map((b, i) =>
          b.type === "link" ? (
            <Pressable
              key={i}
              onPress={() => void openExternal(b.url)}
              accessibilityRole="link"
              style={pressScale}
              className="border-line bg-surface hover:bg-chip active:bg-chip flex-row items-center gap-3 rounded-[12px] border px-4 py-3"
            >
              <View className="bg-chip h-9 w-9 items-center justify-center rounded-[8px]">
                <Link2 size={16} color={c.ink2} strokeWidth={2} />
              </View>
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="text-ink text-[15px] font-medium">
                  {b.title || hostOf(b.url)}
                </Text>
                <Text numberOfLines={1} className="text-ink-3 text-[13px]">
                  {hostOf(b.url)}
                </Text>
              </View>
              <ArrowUpRight size={16} color={c.ink3} strokeWidth={2} />
            </Pressable>
          ) : b.type === "heading" ? (
            <Text key={i} selectable className={`text-ink font-semibold tracking-[-0.01em] ${b.level === 1 ? "mt-4 text-[24px]" : "mt-2 text-[20px]"}`}>
              {b.text}
            </Text>
          ) : b.text ? (
            <Text key={i} selectable className="text-ink-2 text-[17px] leading-[28px]">
              {b.text}
            </Text>
          ) : null,
        )}
      </View>
    </View>
  );
}

const time12 = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};

/** A promised task: what was promised, by when, and whether it's done. Re-checked every 30 seconds. */
function PromiseView({ view }: { view: Extract<SharedView, { kind: "task" }> }) {
  const c = useThemeColors();
  const today = new Date().toISOString().slice(0, 10);
  const late = !view.done && view.due_date !== null && view.due_date < today;
  return (
    <View className="items-center py-6">
      <Text className="text-ink-3 text-center text-[14px] font-medium">{view.from ? `${view.from} promised you` : "A promise to you"}</Text>
      <Text selectable className="text-ink mt-3 text-center font-serif text-[32px] font-bold leading-[40px] tracking-[-0.015em]">
        {view.title}
      </Text>
      {view.due_date ? (
        <Text style={TABULAR} className="text-ink-2 mt-3 text-center text-[16px]">
          By {longDay(view.due_date)}
          {view.due_time ? `, ${time12(view.due_time)}` : ""}
        </Text>
      ) : null}
      <View className={`rounded-pill mt-8 flex-row items-center gap-2 px-4 py-2 ${view.done ? "bg-accent/[0.12]" : late ? "bg-high/[0.1]" : "bg-chip"}`}>
        {view.done ? <CheckCircle2 size={18} color={c.accent} strokeWidth={2.2} /> : <Circle size={18} color={late ? c.high : c.ink3} strokeWidth={2.2} />}
        <Text className={`text-[16px] font-semibold ${view.done ? "text-accent" : late ? "text-high" : "text-ink-2"}`}>
          {view.done ? `Done${view.done_at ? ` · ${longDay(view.done_at)}` : ""}` : late ? "Not done yet · past the day" : "Not done yet"}
        </Text>
      </View>
      {!view.done ? <Text className="text-ink-3 mt-3 text-center text-[13px]">This page updates when it's done.</Text> : null}
    </View>
  );
}

/** A space: what it's for, how far along, its tasks and the titles of its pages. */
function SpaceView({ view }: { view: Extract<SharedView, { kind: "space" }> }) {
  const c = useThemeColors();
  const [showDone, setShowDone] = useState(false);
  const open = view.tasks.filter((t) => !t.done);
  const done = view.tasks.filter((t) => t.done);
  const total = view.tasks.length;
  const today = new Date().toISOString().slice(0, 10);

  const task = (t: (typeof view.tasks)[number], i: number) => (
    <View key={i} className={`flex-row items-center gap-3 py-3 ${i > 0 ? "border-line border-t" : ""}`}>
      {t.done ? <CheckCircle2 size={18} color={c.accent} strokeWidth={2} /> : <Circle size={18} color={c.ink3} strokeWidth={2} />}
      <Text selectable className={`flex-1 text-[15px] leading-[21px] ${t.done ? "text-ink-3 line-through" : "text-ink"}`}>
        {t.title}
      </Text>
      {t.due_date ? (
        <Text style={TABULAR} className={`text-[13px] ${!t.done && t.due_date < today ? "text-high font-medium" : "text-ink-3"}`}>
          {shortDay(t.due_date)}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View>
      <View className="flex-row items-center gap-4">
        <SpaceMark space={{ icon: view.icon }} size={56} />
        <View className="min-w-0 flex-1">
          <Text className="text-ink-3 text-[13px] font-medium">Space</Text>
          <Text selectable className="text-ink font-serif text-[32px] font-bold leading-[40px] tracking-[-0.015em]">
            {view.name}
          </Text>
        </View>
      </View>

      {view.goal || view.due_date ? (
        <View className="mt-4 flex-row flex-wrap items-center gap-2">
          {view.goal ? <Text className="text-ink-2 text-[17px] leading-[26px]">{view.goal}</Text> : null}
          {view.due_date ? (
            <View className="bg-chip rounded-pill px-2.5 py-1">
              <Text style={TABULAR} className="text-ink-2 text-[13px] font-medium">
                Due {longDay(view.due_date)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {total > 0 ? (
        <View className="mt-6">
          <View className="bg-chip h-[8px] overflow-hidden rounded-full">
            <View style={{ width: `${(done.length / total) * 100}%`, height: "100%", backgroundColor: c.accent, borderRadius: 99 }} />
          </View>
          <Text style={TABULAR} className="text-ink-3 mt-2 text-[13px]">
            {done.length} of {total} tasks done
          </Text>
        </View>
      ) : null}

      {open.length > 0 || done.length > 0 ? (
        <View className="mt-10">
          <Text className="text-ink text-[17px] font-semibold">Tasks</Text>
          <View className="border-line bg-surface mt-3 rounded-[14px] border px-4">
            {open.length > 0 ? open.map(task) : <Text className="text-ink-3 py-3 text-[15px]">Everything's done.</Text>}
          </View>
          {done.length > 0 ? (
            <>
              <Pressable onPress={() => setShowDone((v) => !v)} accessibilityRole="button" className="mt-3 flex-row items-center gap-1.5 py-1">
                <View style={{ transform: [{ rotate: showDone ? "0deg" : "-90deg" }] }}>
<ChevronDown size={14} color={c.ink3} strokeWidth={2.2} />
</View>
                <Text className="text-ink-3 text-[13px] font-medium">{done.length} done</Text>
              </Pressable>
              {showDone ? <View className="border-line bg-surface mt-2 rounded-[14px] border px-4">{done.map(task)}</View> : null}
            </>
          ) : null}
        </View>
      ) : null}

      {view.pages.length > 0 ? (
        <View className="mt-10">
          <Text className="text-ink text-[17px] font-semibold">Notes and ideas</Text>
          <View className="mt-3 flex-row flex-wrap gap-2">
            {view.pages.map((p, i) => (
              <View key={i} className="border-line bg-surface flex-row items-center gap-2 rounded-[10px] border px-3 py-2" style={{ maxWidth: "100%" }}>
                {p.kind === "idea" ? <Lightbulb size={14} color={c.ink3} strokeWidth={2} /> : <FileText size={14} color={c.ink3} strokeWidth={2} />}
                <Text numberOfLines={1} className="text-ink-2 flex-shrink text-[14px]">
                  {p.title}
                </Text>
              </View>
            ))}
          </View>
          <Text className="text-ink-3 mt-2 text-[12px]">Only titles are shared for a space's notes and ideas.</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A quiet "made with Nox" card: every shared page is also a way to find Nox. */
function Footer({ home }: { home: string }) {
  return (
    <View className="border-line mt-16 items-center border-t pt-8">
      <Text className="text-ink-3 text-center text-[13px]">Shared from Nox — tasks, ideas and notes in one calm place.</Text>
      <Pressable
        onPress={() => void Linking.openURL(`mailto:${REPORT_TO}?subject=${encodeURIComponent("Report a shared page")}&body=${encodeURIComponent(`Page: ${typeof window !== "undefined" ? window.location.href : ""}\nWhat's wrong:`)}`)}
        accessibilityRole="link"
        className="mt-2"
      >
        <Text className="text-ink-3 text-[12px] underline">Report this page</Text>
      </Pressable>
      <Pressable
        onPress={() => void Linking.openURL(home)}
        accessibilityRole="link"
        style={pressScale}
        className="border-line hover:bg-chip active:bg-chip mt-3 rounded-pill border px-4 py-2"
      >
        <Text className="text-ink-2 text-[13px] font-semibold">Try Nox</Text>
      </Pressable>
    </View>
  );
}
