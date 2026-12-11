import { AiRepository } from "@nox/api";
import { brainDumpTasks, useCreateIdea, useCreateTask, useSpaces, useThemeColors, type DumpTask } from "@nox/features";
import { capitalize, formatTime12, relativeDayLabel, todayKey } from "@nox/utils";
import { useLocalSearchParams } from "expo-router";
import { Circle, CircleCheck, FileText, Image as ImageIcon, Lightbulb, Link2, MessageCircleQuestion, Mic, Square, Wand2, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAware } from "../components/keyboard-aware";
import { WithSidebar } from "../components/with-sidebar";
import { AutoGrowInput } from "../components/blocks/auto-grow-input";
import { SpaceMark } from "../components/brain/space-mark";
import { pressScale, TABULAR } from "../components/menu";
import { plural } from "../lib/confirm";
import { useDictation } from "../lib/dictation";
import { goBack } from "../lib/go-back";
import { useAiCall, useAiEnabled } from "../lib/use-ai";
import { useIsDesktop } from "../lib/use-responsive";
import { SubPageHeader } from "../components/page-header";
import { localDate } from "../components/tasks/task-properties";
import { useAssistant } from "../components/assistant/use-assistant";
import { takeTrusted } from "../lib/trusted-text";
import { MAX_SCREENSHOT_CHARS, pickScreenshot, takeSharedScreenshot, type Screenshot } from "../lib/screenshot";

type Step = { title: string; date: string | null; time: string | null; minutes: number | null; keep: boolean };
type Kind = "task" | "idea" | "note" | "link" | "question";
/**
 * One thing found in the dump. `remind`: from a screenshot, so a task with a time also gets a reminder
 * at that time. Ideas carry Nox AI's read of them and next steps; a question carries its answer.
 */
type Row = DumpTask & {
  key: string;
  kind: Kind;
  keep: boolean;
  notes?: string | null;
  url?: string | null;
  analysis?: string | null;
  steps?: Step[];
  remind?: boolean;
  answer?: string | null;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Brain dump: say (or type) everything on your mind in one go, and Nox sorts it — tasks with their
 * days and times, ideas thought through with next steps (research first), notes, links and
 * questions. You check the list, untick what you don't want, then add it.
 * With Nox AI on, one request reads it; without, it's split by sentence and read like quick add.
 * With Nox AI on, a screenshot works too (picked here, or shared to Nox on Android): a chat, a notice,
 * a bill. What it finds is only a suggestion until the user adds it, as text in a picture is
 * someone else's words.
 * It's also where Talk to Nox's links land (Siri, the widgets, Spotlight): `?text=…` fills the box
 * (and Siri's "Add to Nox" reads it at once), `?listen=1` starts the mic.
 */
export default function BrainDumpScreen() {
  const c = useThemeColors();
  const isDesktop = useIsDesktop();
  const aiOn = useAiEnabled();
  const sort = useAiCall(AiRepository.brainDump);
  const readShot = useAiCall(AiRepository.readScreenshot);
  const assistant = useAssistant();
  const params = useLocalSearchParams<{ shot?: string; text?: string; listen?: string }>();
  const createTask = useCreateTask();
  const createIdea = useCreateIdea();
  const { data: allSpaces = [] } = useSpaces();
  const spaces = allSpaces.filter((s) => !s.archived);
  const today = todayKey();

  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const dictation = useDictation((heard) => setText((t) => (t.trim() ? `${t.trim()} ${heard}` : heard)));

  const toRows = (items: (DumpTask & Partial<Row>)[]): Row[] => items.map((t, i) => ({ kind: "task", ...t, key: `${i}:${t.title}`, keep: true }));
  const draftRow = (d: { title: string; date?: string; time?: string; duration_minutes?: number; priority?: DumpTask["priority"] }) => ({
    title: d.title,
    date: d.date ?? null,
    time: d.date && d.time ? d.time : null,
    minutes: d.duration_minutes ?? null,
    priority: d.priority ?? "medium",
  });

  /** Reads the dump into the review list, and returns that list (empty if there was nothing). */
  const read = async (input = text): Promise<Row[]> => {
    const t = input.trim();
    if (!t) return [];
    if (dictation.listening) dictation.stop();
    setNote(null);
    if (aiOn) {
      const res = await sort.run(t.slice(0, 6000), today);
      if (res && res.items.length > 0) {
        const found = toRows(
            res.items.map((it) => ({
              ...draftRow(it),
              kind: it.kind,
              notes: it.notes ?? null,
              url: it.url ?? null,
              analysis: it.kind === "idea" ? (it.analysis ?? null) : null,
              steps: it.kind === "idea" ? it.steps.map((st) => ({ ...draftRow(st), keep: true })) : [],
            })),
        );
        setRows(found);
        return found;
      }
      if (!res) setNote("Nox AI couldn't read it, so it was split by sentence instead.");
    }
    const found = toRows(brainDumpTasks(t, today));
    setRows(found);
    return found;
  };

  const readPicture = async (shot: Screenshot) => {
    setNote(null);
    if (!aiOn) {
      setNote("Turn on Nox AI in Settings to read screenshots.");
      return;
    }
    if (shot.base64.length > MAX_SCREENSHOT_CHARS) {
      setNote("That picture is too big. Try a screenshot instead of a photo.");
      return;
    }
    const res = await readShot.run(shot.base64, shot.mime, today);
    if (!res) return;
    setRows(toRows(res.tasks.map((d) => ({ ...draftRow(d), notes: d.notes ?? null, remind: true }))));
  };

  const pick = async () => {
    const shot = await pickScreenshot().catch(() => null);
    if (shot) await readPicture(shot);
  };

  // Arriving from outside, once: a shared picture (Android), text from Siri or a link, or "listen".
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    arrived.current = true;
    if (params.shot === "1") {
      const shot = takeSharedScreenshot();
      if (shot) void readPicture(shot);
      return;
    }
    const raw = one(params.text);
    if (raw.trim()) {
      const t = raw.trim().slice(0, 6000);
      setText(t);
      // Siri's "Add to Nox" is the user's own words: read them now. A link (anyone can send one) only fills the box.
      if (takeTrusted(raw)) void readAndSave(t);
      return;
    }
    if (params.listen === "1" && dictation.supported) dictation.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ask = async (r: Row) => {
    setAsking(r.key);
    const res = await assistant.save({ kind: "question", title: r.title }, r.key, r.title);
    setAsking(null);
    patchRow(r.key, { answer: res.answer?.answer ?? res.error ?? "Couldn't answer that just now." });
  };

  const kept = rows?.filter((r) => r.keep && r.kind !== "question" && r.title.trim()) ?? [];
  const keptSteps = (r: Row) => (r.steps ?? []).filter((st) => st.keep && st.title.trim());
  const addCount = kept.reduce((n, r) => n + 1 + (r.kind === "idea" ? keptSteps(r).length : 0), 0);
  const onlyTasks = kept.every((r) => r.kind === "task");

  /** Adds the ticked rows (or `list`), then goes back to Tasks unless `stay`. */
  const add = (list: Row[] = kept, stay = false) => {
    const now = Date.now();
    const task = (t: { title: string; date: string | null; time: string | null; minutes: number | null; priority: DumpTask["priority"] }, notes: string | null, remindAt: Date | null) =>
      createTask.create({
        title: t.title.trim().slice(0, 200),
        notes: notes?.trim() ? notes.trim().slice(0, 2000) : null,
        due_date: t.date,
        due_time: t.date ? t.time : null,
        ...(t.minutes ? { duration_minutes: t.minutes } : {}),
        // From a screenshot: remind at the time it gives (a time already past would never ring).
        reminder_times: remindAt && remindAt.getTime() > now ? [remindAt.toISOString()] : [],
        priority: t.priority,
        repeat: "none",
        repeat_config: null,
        ...(spaceId ? { space_id: spaceId } : {}),
        // No day and no space yet: it waits in the Inbox to be sorted.
        ...(!spaceId && !t.date ? { inbox: true } : {}),
      });
    for (const r of list) {
      if (r.kind === "task") task(r, r.notes ?? null, r.remind && r.date && r.time ? localDate(r.date, r.time) : null);
      else if (r.kind === "idea") {
        const steps = keptSteps(r);
        createIdea.create({
          title: r.title.trim().slice(0, 200),
          description: null,
          content: [
            ...(r.analysis ? [{ type: "paragraph" as const, text: r.analysis }] : []),
            ...(r.notes ? [{ type: "paragraph" as const, text: r.notes }] : []),
            ...(steps.length ? [{ type: "paragraph" as const, text: `Next steps:\n${steps.map((st, i) => `${i + 1}. ${st.title}`).join("\n")}` }] : []),
          ],
          priority: r.priority,
          status: "raw",
          tags: [],
          space_id: spaceId,
          stage: null,
        });
        steps.forEach((st, i) => task({ ...st, priority: r.priority }, `Step ${i + 1} for the idea “${r.title.trim()}”`, null));
      } else void assistant.save({ kind: r.kind, title: r.title.trim(), body: r.notes ?? undefined, url: r.url ?? undefined }, r.key, r.title);
    }
    if (!stay) goBack("/tasks");
  };

  /**
   * Siri's "Add to Nox": the user's own words, so everything found is saved straight away, as Talk to
   * Nox did. A question stays on screen to be asked; otherwise it steps back to Tasks.
   */
  const readAndSave = async (t: string) => {
    const found = await read(t);
    const saving = found.filter((r) => r.kind !== "question" && r.title.trim());
    const questions = found.filter((r) => r.kind === "question");
    if (saving.length === 0) return;
    add(saving, questions.length > 0);
    if (questions.length > 0) {
      setRows(questions);
      setNote(`Saved ${plural(saving.length, "item")}.`);
    }
  };

  const patchRow = (key: string, p: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ...p } : r)) ?? null);
  const patchStep = (key: string, i: number, p: Partial<Step>) =>
    setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, steps: r.steps?.map((st, j) => (j === i ? { ...st, ...p } : st)) } : r)) ?? null);

  return (
    <SafeAreaView className="bg-bg flex-1" edges={["top"]}>
      <KeyboardAware>
      <WithSidebar>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 120, ...(isDesktop ? { paddingTop: 16 } : null) }}>
        <View className="px-screen" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
          <SubPageHeader
            title="Brain dump"
            back="/tasks"
            intro={`Say or type everything on your mind — “call mum tomorrow at 6, renew the passport, and book the dentist next week”. Nox sorts it into tasks${aiOn ? ", and thinks your ideas through into next steps. Notes, links and questions work too, or pick a screenshot of a chat, notice or bill" : ""}.${!dictation.supported ? " On a phone, use your keyboard's mic." : ""}`}
          />

          {rows === null ? (
            <>
              <View className="bg-surface border-line mt-4 rounded-[14px] border px-3 py-3">
                <AutoGrowInput
                  value={dictation.interim ? `${text}${text ? " " : ""}${dictation.interim}` : text}
                  onChangeText={setText}
                  autoFocus={!dictation.supported}
                  placeholder="Everything you need to do…"
                  placeholderTextColor={c.ink3}
                  accessibilityLabel="Brain dump"
                  maxLength={6000}
                  minHeight={140}
                  className="text-ink text-[16px]"
                  style={{ lineHeight: 24 }}
                />
              </View>
              {dictation.error ? <Text className="text-high mt-2 text-[13px]">{dictation.error}</Text> : null}
              {sort.error ? <Text className="text-high mt-2 text-[13px]">{sort.error}</Text> : null}
              {readShot.error ? <Text className="text-high mt-2 text-[13px]">{readShot.error}</Text> : null}
              {note && rows === null ? <Text className="text-ink-3 mt-2 text-[13px]">{note}</Text> : null}
              <View className="mt-3 flex-row items-center gap-2">
                {dictation.supported ? (
                  <Pressable
                    onPress={dictation.listening ? dictation.stop : dictation.start}
                    accessibilityRole="button"
                    accessibilityLabel={dictation.listening ? "Stop listening" : "Start talking"}
                    style={pressScale}
                    className={`h-[44px] flex-row items-center gap-2 rounded-[12px] px-4 ${dictation.listening ? "bg-high" : "bg-chip hover:opacity-80"}`}
                  >
                    {dictation.listening ? <Square size={14} color="#fff" strokeWidth={2.4} /> : <Mic size={16} color={c.ink2} strokeWidth={2} />}
                    <Text className={`text-[15px] font-semibold ${dictation.listening ? "text-white" : "text-ink-2"}`}>{dictation.listening ? "Stop" : "Talk"}</Text>
                  </Pressable>
                ) : null}
                {aiOn ? (
                  <Pressable
                    onPress={() => void pick()}
                    disabled={readShot.busy}
                    accessibilityRole="button"
                    accessibilityLabel="Read a screenshot"
                    style={pressScale}
                    className="bg-chip h-[44px] flex-row items-center gap-2 rounded-[12px] px-4 hover:opacity-80"
                  >
                    <ImageIcon size={16} color={c.ink2} strokeWidth={2} />
                    <Text className="text-ink-2 text-[15px] font-semibold">{readShot.busy ? "Reading…" : "Screenshot"}</Text>
                  </Pressable>
                ) : null}
                <View className="flex-1" />
                <Pressable
                  onPress={() => void read()}
                  disabled={!text.trim() || sort.busy}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !text.trim() || sort.busy }}
                  style={pressScale}
                  className={`h-[44px] flex-row items-center gap-2 rounded-[12px] px-4 ${text.trim() && !sort.busy ? "bg-accent" : "bg-chip"}`}
                >
                  <Wand2 size={16} color={text.trim() && !sort.busy ? c.onAccent : c.ink3} strokeWidth={2} />
                  <Text className={`text-[15px] font-semibold ${text.trim() && !sort.busy ? "text-on-accent" : "text-ink-3"}`}>{sort.busy ? "Thinking…" : "Sort it"}</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <View className="mt-5 flex-row items-center">
                <Text className="text-ink flex-1 text-[17px] font-semibold">{rows.length === 0 ? "Nothing found" : rows.every((r) => r.kind === "task") ? plural(rows.length, "task") : plural(rows.length, "thing")}</Text>
                <Pressable onPress={() => { setRows(null); readShot.reset(); sort.reset(); }} accessibilityRole="button" className="hover:bg-chip active:bg-chip rounded-[8px] px-2 py-1">
                  <Text className="text-ink-2 text-[13px] font-medium">{readShot.result ? "Back" : "Edit the text"}</Text>
                </Pressable>
              </View>
              {note ? <Text className="text-ink-3 mt-1 text-[13px]">{note}</Text> : null}
              <View className="border-line bg-surface mt-2 rounded-[12px] border">
                {rows.map((r, i) => {
                  const Icon = { task: null, idea: Lightbulb, note: FileText, link: Link2, question: MessageCircleQuestion }[r.kind];
                  return (
                    <View key={r.key} className={`px-3 py-2 ${i > 0 ? "border-line border-t" : ""}`}>
                      <View className="flex-row items-center gap-2.5">
                        {r.kind === "question" ? (
                          <MessageCircleQuestion size={18} color={c.ink3} strokeWidth={2} />
                        ) : (
                          <Pressable onPress={() => patchRow(r.key, { keep: !r.keep })} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: r.keep }} accessibilityLabel={`Add “${r.title}”`}>
                            {r.keep ? <CircleCheck size={18} color={c.accent} strokeWidth={2} /> : <Circle size={18} color={c.ink3} strokeWidth={2} />}
                          </Pressable>
                        )}
                        {Icon && r.kind !== "question" ? <Icon size={14} color={r.kind === "idea" ? c.medium : c.ink3} strokeWidth={2.2} /> : null}
                        <TextInput
                          value={r.title}
                          onChangeText={(v) => patchRow(r.key, { title: v })}
                          maxLength={200}
                          accessibilityLabel={`${r.kind} title`}
                          className={`flex-1 text-[15px] ${r.keep || r.kind === "question" ? "text-ink" : "text-ink-3 line-through"} ${r.kind === "idea" ? "font-semibold" : ""}`}
                          style={{ paddingVertical: 4 }}
                        />
                        {r.kind === "task" && r.date ? (
                          <Pressable onPress={() => patchRow(r.key, { date: null, time: null })} accessibilityRole="button" accessibilityLabel="Remove the day" className="bg-chip flex-row items-center gap-1 rounded-[6px] px-1.5 py-0.5">
                            <Text style={TABULAR} className="text-ink-2 text-[12px]">
                              {capitalize(relativeDayLabel(r.date, today))}
                              {r.time ? ` ${formatTime12(r.time)}` : ""}
                            </Text>
                            <X size={11} color={c.ink3} strokeWidth={2.4} />
                          </Pressable>
                        ) : null}
                        {r.kind === "task" && r.priority === "high" ? <Text className="text-high text-[12px] font-semibold">!</Text> : null}
                        {r.kind === "question" && !r.answer ? (
                          <Pressable onPress={() => void ask(r)} disabled={asking !== null} accessibilityRole="button" className="bg-chip rounded-[8px] px-2.5 py-1">
                            <Text className="text-ink-2 text-[13px] font-semibold">{asking === r.key ? "Asking…" : "Ask"}</Text>
                          </Pressable>
                        ) : null}
                      </View>
                      {r.kind === "question" && r.answer ? <Text className="text-ink-2 ml-7 mt-1 text-[14px] leading-[20px]">{r.answer}</Text> : null}
                      {r.kind === "idea" && r.keep ? (
                        <View className="ml-7 mt-1">
                          {r.analysis ? <Text className="text-ink-2 text-[14px] leading-[20px]">{r.analysis}</Text> : null}
                          {(r.steps ?? []).length > 0 ? (
                            <View className="mt-2">
                              <Text className="text-ink-3 mb-1 text-[12px] font-semibold">Next steps, added as tasks</Text>
                              {r.steps!.map((st, j) => (
                                <View key={j} className="flex-row items-center gap-2 py-0.5">
                                  <Pressable onPress={() => patchStep(r.key, j, { keep: !st.keep })} hitSlop={6} accessibilityRole="checkbox" accessibilityState={{ checked: st.keep }} accessibilityLabel={`Add step “${st.title}”`}>
                                    {st.keep ? <CircleCheck size={15} color={c.accent} strokeWidth={2} /> : <Circle size={15} color={c.ink3} strokeWidth={2} />}
                                  </Pressable>
                                  <Text className={`flex-1 text-[14px] ${st.keep ? "text-ink" : "text-ink-3 line-through"}`}>
                                    {j + 1}. {st.title}
                                  </Text>
                                  {st.minutes ? (
                                    <Text style={TABULAR} className="text-ink-3 text-[12px]">
                                      {st.minutes < 60 ? `${st.minutes} min` : `${Math.round((st.minutes / 60) * 10) / 10} h`}
                                    </Text>
                                  ) : null}
                                </View>
                              ))}
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              {spaces.length > 0 ? (
                <>
                  <Text className="text-ink-3 mb-1.5 mt-5 text-[12px] font-semibold">Space</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {[{ id: null as string | null, name: "No space" }, ...spaces].map((s) => {
                      const on = spaceId === s.id;
                      return (
                        <Pressable key={s.id ?? "none"} onPress={() => setSpaceId(s.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} className={`h-[34px] flex-row items-center gap-1.5 rounded-pill border px-3 ${on ? "border-accent bg-accent/[0.08]" : "border-line hover:bg-chip active:bg-chip"}`}>
                          {"icon" in s ? <SpaceMark space={s} size={18} /> : null}
                          <Text numberOfLines={1} className={`max-w-[180px] text-[13px] font-medium ${on ? "text-accent" : "text-ink-2"}`}>
                            {s.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
              <Text className="text-ink-3 mt-3 text-[12px]">Tasks with no day and no space wait in your Inbox.</Text>

              <Pressable
                onPress={() => add()}
                disabled={addCount === 0}
                accessibilityRole="button"
                accessibilityState={{ disabled: addCount === 0 }}
                style={pressScale}
                className={`mt-5 h-[50px] items-center justify-center rounded-[12px] ${addCount ? "bg-accent" : "bg-chip"}`}
              >
                <Text className={`text-[15px] font-semibold ${addCount ? "text-on-accent" : "text-ink-3"}`}>Add {plural(addCount, onlyTasks ? "task" : "item")}</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
      </WithSidebar>
      </KeyboardAware>
    </SafeAreaView>
  );
}
