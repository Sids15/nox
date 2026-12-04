import { useThemeColors } from "@nox/features";
import { useLocalSearchParams } from "expo-router";
import { ArrowUp, MessageCircleQuestion, Mic, Square, Undo2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ReportAi } from "../components/ai/ai-ui";
import { useAssistant, type AssistantResult } from "../components/assistant/use-assistant";
import { KindIcon } from "../components/brain/kind-icon";
import { openRef, usePages } from "../components/brain/pages";
import { pressScale, TABULAR } from "../components/menu";
import { WithSidebar } from "../components/with-sidebar";
import { useDictation } from "../lib/dictation";

import { useIsDesktop } from "../lib/use-responsive";
import { SubPageHeader } from "../components/page-header";
import { takeTrusted } from "../lib/trusted-text";
import { goBack } from "../lib/go-back";

const KIND_LABEL = { task: "Task", note: "Note", idea: "Idea", link: "Link", question: "Question" } as const;
const REF_KIND = { task: "task", note: "note", idea: "idea", link: "resource" } as const;
const EXAMPLES = ["Remind me to call mum tomorrow at 6", "Note this: the gate code is 4412", "Idea: a weekly photo journal", "What's due this week?"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Talk to Nox: say or type what you want — "note this…", "remind me to…", "idea: …", a link, or a
 * question — and it's saved straight away, each with Undo. Opened from the Plan sheet, the Tasks
 * shortcuts, and from outside: `/assistant?text=…` fills in the box (Siri's "Add to Nox" saves it at
 * once — see lib/trusted-text.ts), and `/assistant?listen=1` starts the mic (the widget, "Talk to
 * Nox", the control).
 */
export default function AssistantScreen() {
  const c = useThemeColors();
  const isDesktop = useIsDesktop();
  const params = useLocalSearchParams<{ text?: string; listen?: string }>();
  const pages = usePages();
  const assistant = useAssistant();
  const [draft, setDraft] = useState("");
  const [feed, setFeed] = useState<AssistantResult[]>([]);
  const ran = useRef(false);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t) return;
    setDraft("");
    const done = await assistant.run(t);
    if (done.length) setFeed((f) => [...done, ...f]);
  };
  // What's heard goes straight in: speaking is the command.
  const dictation = useDictation((heard) => void send(heard));

  // Text passed in: from Siri's "Add to Nox" it's saved at once; from a link (which anyone can
  // send) it only fills in the box, and you tap Send.
  useEffect(() => {
    const raw = one(params.text);
    const t = raw.trim();
    if (t && !ran.current) {
      ran.current = true;
      if (takeTrusted(raw)) {
        // Siri's "Add to Nox": save it, show what was saved for a moment, then step out of the way.
        void send(t.slice(0, 2000)).then(() => {
          autoClose.current = setTimeout(() => goBack("/tasks"), 1800);
        });
      } else setDraft(t.slice(0, 2000));
    }
  }, [params.text]); // eslint-disable-line react-hooks/exhaustive-deps

  // Closing after a Siri add waits for nothing else: typing or speaking keeps the screen open.
  const autoClose = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepOpen = () => {
    if (autoClose.current) clearTimeout(autoClose.current);
    autoClose.current = null;
  };
  useEffect(() => keepOpen, []);
  useEffect(() => {
    if (draft || dictation.listening) keepOpen();
  }, [draft, dictation.listening]);

  // From the widget's mic, Siri or the Control Center button: start listening straight away, once.
  const listened = useRef(false);
  useEffect(() => {
    if (one(params.listen) === "1" && dictation.supported && !listened.current) {
      listened.current = true;
      dictation.start();
    }
  }, [params.listen, dictation.supported]); // eslint-disable-line react-hooks/exhaustive-deps

  const undo = (r: AssistantResult) => {
    assistant.undo(r);
    setFeed((f) => f.map((x) => (x.key === r.key ? { ...x, undone: true } : x)));
  };

  const open = (r: AssistantResult) => {
    if (!r.id || r.kind === "question") return;
    const kind = REF_KIND[r.kind];
    openRef({ kind, id: r.id }, kind === "resource" ? pages.resource(r.id) : undefined);
  };

  const card = (r: AssistantResult) => (
    <View key={r.key} className="border-line bg-surface mt-2.5 rounded-[14px] border px-4 py-3" style={r.undone ? { opacity: 0.55 } : undefined}>
      <View className="flex-row items-center gap-2">
        {r.kind === "question" ? <MessageCircleQuestion size={14} color={c.ink3} strokeWidth={2} /> : <KindIcon kind={REF_KIND[r.kind]} color={c.ink3} size={14} />}
        <Text className="text-ink-3 flex-1 text-[12px] font-semibold">{r.undone ? `${KIND_LABEL[r.kind]} · undone` : r.kind === "question" ? "You asked" : `${KIND_LABEL[r.kind]} saved`}</Text>
        {r.id && !r.undone ? (
          <Pressable onPress={() => undo(r)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Undo: ${r.title}`} style={pressScale} className="hover:bg-chip active:bg-chip h-[30px] flex-row items-center gap-1 rounded-[8px] px-2">
            <Undo2 size={13} color={c.ink2} strokeWidth={2.2} />
            <Text className="text-ink-2 text-[13px] font-semibold">Undo</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={() => open(r)} disabled={!r.id || r.undone} accessibilityRole={r.id ? "link" : undefined}>
        <Text className={`mt-1 text-[16px] font-semibold ${r.undone ? "text-ink-3 line-through" : "text-ink"}`}>{r.title}</Text>
        {r.detail ? <Text className="text-ink-3 mt-0.5 text-[13px]" numberOfLines={1}>{r.detail}</Text> : null}
      </Pressable>
      {r.kind === "question" ? (
        r.answer?.answer ? (
          <>
            <Text className="text-ink-2 mt-2 text-[15px] leading-[22px]">{r.answer.answer}</Text>
            <ReportAi />
          </>
        ) : (
          <Text className="text-ink-3 mt-2 text-[14px]">{r.error ?? "No answer."}</Text>
        )
      ) : null}
    </View>
  );

  const listening = dictation.listening;
  return (
    <SafeAreaView className="bg-bg flex-1" edges={["top"]}>
      <WithSidebar>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 120, ...(isDesktop ? { paddingTop: 16 } : null) }}>
          <View className="px-screen" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
            <SubPageHeader
              title="Talk to Nox"
              back="/tasks"
              intro="Say what you want and it's saved right away — a task, a note, an idea or a link. Ask a question and Nox answers from your things."
            />

            {/* The mic: the one big thing on the page. */}
            {dictation.supported ? (
              <View className="mt-7 items-center">
                <Pressable
                  onPress={listening ? dictation.stop : dictation.start}
                  accessibilityRole="button"
                  accessibilityLabel={listening ? "Stop listening" : "Talk to Nox"}
                  style={pressScale}
                  className={`h-[88px] w-[88px] items-center justify-center rounded-full ${listening ? "bg-high" : "bg-accent"}`}
                >
                  {listening ? <Square size={26} color={c.onAccent} fill={c.onAccent} strokeWidth={2} /> : <Mic size={34} color={c.onAccent} strokeWidth={2} />}
                </Pressable>
                <Text className="text-ink-2 mt-3 min-h-[22px] text-center text-[15px]" accessibilityLiveRegion="polite">
                  {listening ? dictation.interim || "Listening…" : assistant.busy ? "Saving…" : "Tap and speak"}
                </Text>
                {dictation.error ? <Text className="text-high mt-1 text-center text-[13px]">{dictation.error}</Text> : null}
              </View>
            ) : null}

            {/* Or type it. */}
            <View className="bg-surface border-line mt-6 flex-row items-center gap-2 rounded-[14px] border py-1.5 pl-3.5 pr-1.5">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={() => void send(draft)}
                placeholder={dictation.supported ? "Or type it…" : "Note this…, remind me to…, idea: …"}
                placeholderTextColor={c.ink3}
                returnKeyType="send"
                enterKeyHint="send"
                maxLength={2000}
                accessibilityLabel="Tell Nox"
                className="text-ink min-w-0 flex-1 text-[16px]"
                style={{ paddingVertical: 8 }}
              />
              <Pressable
                onPress={() => void send(draft)}
                disabled={!draft.trim() || assistant.busy}
                accessibilityRole="button"
                accessibilityLabel="Send"
                style={(st) => ({ ...pressScale(st), opacity: draft.trim() ? 1 : 0.45 })}
                className="bg-accent h-[38px] w-[38px] items-center justify-center rounded-[11px]"
              >
                {assistant.busy ? <ActivityIndicator size="small" color={c.onAccent} /> : <ArrowUp size={18} color={c.onAccent} strokeWidth={2.4} />}
              </Pressable>
            </View>
            {assistant.error ? <Text className="text-high mt-2 text-[13px]">{assistant.error}</Text> : null}

            {feed.length === 0 ? (
              <View className="mt-6">
                <Text className="text-ink-3 mb-2 text-[12px] font-semibold">Try</Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {EXAMPLES.map((e) => (
                    <Pressable key={e} onPress={() => setDraft(e)} accessibilityRole="button" accessibilityLabel={`Use example: ${e}`} style={pressScale} className="border-line hover:bg-surface active:bg-chip rounded-pill border px-3 py-[7px]">
                      <Text className="text-ink-2 text-[13px]">{e}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <View className="mt-4">{feed.map(card)}</View>
            )}

            {/* Siri and the Action button: built into the iPhone app (targets/widget/_shared). */}
            {Platform.OS === "ios" ? (
              <View className="border-line mt-8 rounded-[14px] border px-4 py-3.5">
                <Text className="text-ink text-[15px] font-semibold">Use it with Siri</Text>
                {[
                  "Say “Hey Siri, talk to Nox” — Nox opens, listening.",
                  "Say “Hey Siri, add to Nox”, then what to save — it's saved without opening anything else.",
                  "iPhone 15 Pro and later: Settings → Action Button → Controls → Talk to Nox.",
                ].map((step, i) => (
                  <View key={i} className="mt-2 flex-row gap-2.5">
                    <Text style={TABULAR} className="text-ink-3 w-4 text-[13px] font-semibold">
                      {i + 1}
                    </Text>
                    <Text className="text-ink-2 flex-1 text-[13px] leading-[19px]">{step}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </WithSidebar>
    </SafeAreaView>
  );
}
