import { useThemeColors } from "@nox/features";
import { router } from "expo-router";
import { ArrowRight, Bookmark, CalendarDays, Download, FileText, Layers, ShieldCheck, Sparkles, ToggleRight, type LucideIcon } from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { COVER, COVER_DIM, COVER_INK } from "../auth-shell";
import { GRIEVANCE } from "../legal/legal-page";
import { pressScale } from "../menu";
import { useIsDesktop } from "../../lib/use-responsive";
import { AskMock, CalendarMock, NotesMock, SavedMock, SpaceMock } from "./feature-demos";
import { HeroMock } from "./mocks";

/** What Nox does, in the product's own words, each beside a picture of it working. No claims it can't back. */
const FEATURES: { Icon: LucideIcon; title: string; body: string; points: string[]; Mock: (p: { wide: boolean }) => ReactNode }[] = [
  {
    Icon: Sparkles,
    title: "Say it, and it's filed",
    body: "Say “note this…”, “remind me to…” or “idea: …” and Nox saves it in the right place straight away, with Undo. Ask a question and it answers from your own things.",
    points: ["Type or speak", "Dates and times filled in for you", "AI is optional, and off with one switch"],
    Mock: AskMock,
  },
  {
    Icon: CalendarDays,
    title: "Your day, planned",
    body: "Today, upcoming and a calendar view, with priorities, times and repeats. Type “call mum tomorrow at 6” and the date is filled in.",
    points: ["Day and 3-day calendar", "Optional Google Calendar sync, both ways", "Your other events show as busy time"],
    Mock: CalendarMock,
  },
  {
    Icon: FileText,
    title: "Notes and ideas",
    body: "Notes with folders, checklists, pictures and voice. Ideas that grow from a rough thought into something you act on.",
    points: ["Folders, tags and pins", "Checklists inside notes", "Give an idea a priority when it's ready"],
    Mock: NotesMock,
  },
  {
    Icon: Bookmark,
    title: "Links worth keeping",
    body: "Paste a link and Nox saves the title and preview. Videos, pictures and quotes too, sorted by tags.",
    points: ["Save from your browser or the share sheet", "Filter by links, videos, pictures, snippets"],
    Mock: SavedMock,
  },
  {
    Icon: Layers,
    title: "Spaces for projects",
    body: "One place per project — its tasks, notes and links together. Invite people to work on it with you.",
    points: ["Shared tasks with who's doing what", "Progress at a glance"],
    Mock: SpaceMock,
  },
];

const TRUST: { Icon: LucideIcon; title: string; body: string }[] = [
  { Icon: ToggleRight, title: "AI is your choice", body: "AI features are optional, and you can switch them off at any time." },
  { Icon: CalendarDays, title: "Calendar, only for tasks", body: "Google Calendar is used only to sync your tasks; your other events aren't stored." },
  { Icon: Download, title: "Take it with you", body: "Export everything, or delete your account and all of it, from Settings." },
];

function PrimaryButton({ label, onPress, size = "lg" }: { label: string; onPress: () => void; size?: "sm" | "lg" }) {
  const c = useThemeColors();
  const lg = size === "lg";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={pressScale}
      className={`bg-accent hover:opacity-90 flex-row items-center justify-center gap-2 rounded-[12px] ${lg ? "h-[52px] px-6" : "h-[40px] px-4"}`}
    >
      <Text className={`text-on-accent font-semibold ${lg ? "text-[16px]" : "text-[14px]"}`}>{label}</Text>
      <ArrowRight size={lg ? 18 : 16} color={c.onAccent} strokeWidth={2.4} />
    </Pressable>
  );
}

/**
 * nox-app.in for someone who isn't signed in: what Nox is, a look at it working, how it treats your
 * data, and the way in. Signed-in people never see it (the root sends them straight to Tasks).
 */
export function Landing() {
  const c = useThemeColors();
  const wide = useIsDesktop();
  const signUp = () => router.push({ pathname: "/(auth)/login", params: { mode: "signup" } });
  const signIn = () => router.push("/(auth)/login");

  // The browser bar takes the paper colour of the page's top while this page is open.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    const before = metas.map((m) => m.content);
    metas.forEach((m) => (m.content = c.bg));
    return () => metas.forEach((m, i) => (m.content = before[i]!));
  }, [c.bg]);

  const gutter = wide ? 40 : 20;
  const frame = (children: ReactNode, extra?: object, max = 1120) => (
    <View style={[{ width: "100%", maxWidth: max, alignSelf: "center", paddingHorizontal: gutter }, extra]}>{children}</View>
  );

  return (
    <ScrollView className="bg-bg flex-1" contentContainerStyle={{ flexGrow: 1 }}>
      {/* Top bar */}
      {frame(
        <View className="flex-row items-center justify-between" style={{ paddingTop: wide ? 24 : 14 }}>
          <Image source={require("../../assets/nox-wordmark.png")} style={{ width: 64, height: 38, tintColor: c.ink, marginLeft: -3 }} resizeMode="contain" accessibilityLabel="Nox" />
          <View className="flex-row items-center gap-1">
            <Pressable onPress={signIn} accessibilityRole="link" style={pressScale} className="hover:bg-chip active:bg-chip h-[40px] justify-center rounded-[10px] px-3.5">
              <Text className="text-ink text-[15px] font-semibold">Sign in</Text>
            </Pressable>
            {wide ? <PrimaryButton label="Start for free" onPress={signUp} size="sm" /> : null}
          </View>
        </View>,
      )}

      {/* Hero: the promise, the way in, and the product doing its job. */}
      {frame(
        <View className="items-center" style={{ paddingTop: wide ? 88 : 48 }}>
          <Text
            accessibilityRole="header"
            className="text-ink text-center font-bold"
            style={{ fontSize: wide ? 64 : 40, lineHeight: wide ? 68 : 44, letterSpacing: wide ? -2.2 : -1.2, maxWidth: 820 }}
          >
            Plan the day. Catch the idea. Keep what matters.
          </Text>
          <Text className="text-ink-2 mt-5 text-center" style={{ fontSize: wide ? 20 : 17, lineHeight: wide ? 30 : 26, maxWidth: 600 }}>
            Nox is one notebook for your tasks, notes, ideas and links — on your phone and your computer. Say what's on your mind and Nox files it.
          </Text>
          <View className="mt-8 items-center gap-3">
            <PrimaryButton label="Start for free" onPress={signUp} />
            <Text className="text-ink-3 text-[14px]">Free while Nox is in beta.</Text>
          </View>
        </View>,
      )}
      {frame(<HeroMock wide={wide} />, { paddingTop: wide ? 64 : 40 }, 1080)}

      {/* What it does: one section per job, the picture beside the words, sides alternating. */}
      {frame(
        <View style={{ paddingTop: wide ? 136 : 80 }}>
          <Text accessibilityRole="header" className="text-ink font-bold" style={{ fontSize: wide ? 40 : 30, lineHeight: wide ? 46 : 36, letterSpacing: wide ? -1.2 : -0.8, maxWidth: 640 }}>
            Everything in one place
          </Text>
          <Text className="text-ink-2 mt-3 text-[17px] leading-[27px]" style={{ maxWidth: 560 }}>
            Instead of a to-do app, a notes app and a pile of bookmarks, one notebook that knows how they fit together.
          </Text>
          <View style={{ gap: wide ? 120 : 72, marginTop: wide ? 88 : 48 }}>
            {FEATURES.map((f, i) => (
              <View
                key={f.title}
                style={wide ? { flexDirection: i % 2 ? "row-reverse" : "row", alignItems: "center", gap: 72 } : { gap: 28 }}
              >
                <View style={wide ? { flex: 0.85 } : undefined}>
                  <View className="flex-row items-center gap-2.5">
                    <f.Icon size={20} color={c.accent} strokeWidth={2.2} />
                    <Text accessibilityRole="header" className="text-ink font-bold" style={{ fontSize: wide ? 28 : 24, lineHeight: wide ? 34 : 30, letterSpacing: -0.6 }}>
                      {f.title}
                    </Text>
                  </View>
                  <Text className="text-ink-2 mt-3 text-[17px] leading-[27px]">{f.body}</Text>
                  <View className="mt-5 gap-2">
                    {f.points.map((p) => (
                      <View key={p} className="flex-row items-start gap-2.5">
                        <View className="mt-[9px] h-[5px] w-[5px] rounded-full" style={{ backgroundColor: c.accent }} />
                        <Text className="text-ink flex-1 text-[15px] leading-[23px]">{p}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <View style={wide ? { flex: 1 } : undefined}>
                  <f.Mock wide={wide} />
                </View>
              </View>
            ))}
          </View>
        </View>,
      )}

      {/* How your data is treated: the one ink band on the page. */}
      <View style={{ backgroundColor: COVER, marginTop: wide ? 144 : 88 }}>
        {frame(
          <View style={{ paddingVertical: wide ? 96 : 64 }}>
            <View className="flex-row items-center gap-2.5">
              <ShieldCheck size={22} color={COVER_INK} strokeWidth={2} />
              <Text accessibilityRole="header" className="font-bold" style={{ color: COVER_INK, fontSize: wide ? 36 : 28, lineHeight: wide ? 42 : 34, letterSpacing: -1 }}>
                Your notebook stays yours
              </Text>
            </View>
            <View style={wide ? { flexDirection: "row", gap: 48, marginTop: 48 } : { gap: 28, marginTop: 32 }}>
              {TRUST.map((t) => (
                <View key={t.title} style={wide ? { flex: 1 } : undefined} className="gap-2">
                  <t.Icon size={20} color={COVER_DIM} strokeWidth={2} />
                  <Text className="mt-1 text-[17px] font-semibold" style={{ color: COVER_INK }}>
                    {t.title}
                  </Text>
                  <Text className="text-[15px] leading-[23px]" style={{ color: COVER_DIM }}>
                    {t.body}
                  </Text>
                </View>
              ))}
            </View>
            <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link" className="mt-10 flex-row items-center gap-1.5 self-start">
              <Text className="text-[15px] font-semibold" style={{ color: COVER_INK, textDecorationLine: "underline" }}>
                Read the privacy policy
              </Text>
              <ArrowRight size={15} color={COVER_INK} strokeWidth={2.2} />
            </Pressable>
          </View>,
        )}
      </View>

      {/* The way in, once more, for whoever read this far. */}
      {frame(
        <View className="items-center" style={{ paddingVertical: wide ? 128 : 80 }}>
          <Text accessibilityRole="header" className="text-ink text-center font-bold" style={{ fontSize: wide ? 48 : 34, lineHeight: wide ? 54 : 40, letterSpacing: wide ? -1.6 : -1 }}>
            Start your notebook
          </Text>
          <Text className="text-ink-2 mt-3 text-center text-[17px]">Sign up with Apple, Google or email. Free while Nox is in beta.</Text>
          <View className="mt-8">
            <PrimaryButton label="Start for free" onPress={signUp} />
          </View>
        </View>,
      )}

      {/* Footer */}
      <View className="border-line mt-auto border-t">
        {frame(
          <View className="gap-3 py-7" style={wide ? { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } : undefined}>
            <Text className="text-ink-3 text-[13px]">© {new Date().getFullYear()} Nox</Text>
            <View className="flex-row flex-wrap gap-x-5 gap-y-2">
              <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link">
                <Text className="text-ink-2 hover:text-ink text-[13px] font-medium">Privacy</Text>
              </Pressable>
              <Pressable onPress={() => router.push("/terms")} accessibilityRole="link">
                <Text className="text-ink-2 hover:text-ink text-[13px] font-medium">Terms</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL("mailto:hello@nox-app.in")} accessibilityRole="link">
                <Text className="text-ink-2 hover:text-ink text-[13px] font-medium">hello@nox-app.in</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL(`mailto:${GRIEVANCE}`)} accessibilityRole="link">
                <Text className="text-ink-2 hover:text-ink text-[13px] font-medium">Grievance officer</Text>
              </Pressable>
            </View>
          </View>,
        )}
      </View>
    </ScrollView>
  );
}
