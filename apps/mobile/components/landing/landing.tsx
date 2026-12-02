import { useThemeColors } from "@nox/features";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { COVER, COVER_DIM, COVER_INK, NotebookPage } from "../auth-shell";
import { GRIEVANCE } from "../legal/legal-page";
import { pressScale } from "../menu";
import { useIsDesktop } from "../../lib/use-responsive";

/** What Nox does, in the product's own words: one line each, no claims it can't back. */
const FEATURES: { title: string; body: string }[] = [
  { title: "Tasks", body: "Today, upcoming and a calendar view, with priorities, times and repeats. Type “call mum tomorrow at 6” and the date is filled in." },
  { title: "Talk to Nox", body: "Say “note this…”, “remind me to…” or “idea: …” and it's saved straight away, with Undo. Ask a question and Nox answers from your own things." },
  { title: "Notes and ideas", body: "Notes with folders, checklists, pictures and voice. Ideas that grow from a rough thought into something you act on." },
  { title: "Links worth keeping", body: "Paste a link and Nox saves the title and preview. Videos, pictures and snippets too, sorted by tags." },
  { title: "Spaces", body: "One place per project — its tasks, notes and links together. Invite people to work on it with you." },
  { title: "Google Calendar", body: "Optional. Your timed tasks appear on your calendar and stay in step both ways; your other events show as busy time." },
];

const TRUST = [
  "AI features are optional, and you can switch them off at any time.",
  "Google Calendar is used only to sync your tasks; your other events aren't stored.",
  "Export everything, or delete your account and all of it, from Settings.",
];

/**
 * nox-app.in for someone who isn't signed in: what Nox is, what it does, how it treats your data,
 * and the way in. The cover is the notebook's ink cover from the sign-in page; the rest is paper.
 * Signed-in people never see it (the root sends them straight to Tasks).
 */
export function Landing() {
  const c = useThemeColors();
  const wide = useIsDesktop();
  const signUp = () => router.push({ pathname: "/(auth)/login", params: { mode: "signup" } });
  const signIn = () => router.push("/(auth)/login");

  // The browser bar above the page takes the cover's ink, not the paper, while this page is open.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    const before = metas.map((m) => m.content);
    metas.forEach((m) => (m.content = COVER));
    return () => metas.forEach((m, i) => (m.content = before[i]!));
  }, []);

  const frame = (children: ReactNode, extra?: object) => (
    <View style={[{ width: "100%", maxWidth: 1040, alignSelf: "center", paddingHorizontal: wide ? 40 : 20 }, extra]}>{children}</View>
  );

  return (
    <ScrollView className="bg-bg flex-1" contentContainerStyle={{ flexGrow: 1 }}>
      {/* Cover */}
      <View style={{ backgroundColor: COVER }}>
        {frame(
          <>
            <View className="flex-row items-center justify-between" style={{ paddingTop: wide ? 28 : 18 }}>
              <Image source={require("../../assets/nox-wordmark.png")} style={{ width: 70, height: 41, tintColor: COVER_INK, marginLeft: -3 }} resizeMode="contain" accessibilityLabel="Nox" />
              <Pressable onPress={signIn} accessibilityRole="link" style={pressScale} className="h-[44px] justify-center rounded-[12px] px-4" >
                <Text className="text-[15px] font-semibold" style={{ color: COVER_INK }}>
                  Sign in
                </Text>
              </Pressable>
            </View>

            <View style={wide ? { flexDirection: "row", alignItems: "center", gap: 64, paddingVertical: 88 } : { paddingTop: 44, paddingBottom: 48 }}>
              <View style={wide ? { flex: 1.1 } : undefined}>
                <Text
                  accessibilityRole="header"
                  className={`font-serif font-bold tracking-[-0.01em] ${wide ? "text-[44px] leading-[52px]" : "text-[32px] leading-[40px]"}`}
                  style={{ color: COVER_INK }}
                >
                  Plan the day.{"\n"}Catch the idea.{"\n"}Keep what matters.
                </Text>
                <Text className="mt-4 text-[17px] leading-[26px]" style={{ color: COVER_DIM, maxWidth: 480 }}>
                  Nox is one notebook for your tasks, notes, ideas and links — on your phone and your computer. Say what's on your mind and Nox files it.
                </Text>
                <View className="mt-8 flex-row flex-wrap items-center gap-3">
                  <Pressable onPress={signUp} accessibilityRole="button" style={pressScale} className="bg-accent hover:opacity-90 h-[50px] flex-row items-center gap-2 rounded-[12px] px-6">
                    <Text className="text-on-accent text-[16px] font-semibold">Start for free</Text>
                    <ArrowRight size={18} color={c.onAccent} strokeWidth={2.4} />
                  </Pressable>
                  <Text className="text-[14px]" style={{ color: COVER_DIM }}>
                    Free while Nox is in beta.
                  </Text>
                </View>
              </View>
              <View style={wide ? { flex: 1 } : { marginTop: 40 }}>
                <NotebookPage animate />
              </View>
            </View>
          </>,
        )}
      </View>

      {/* What it does: flat rows on the paper, two columns when there's room. */}
      {frame(
        <>
          <Text accessibilityRole="header" className="text-ink font-serif text-[30px] font-bold leading-[36px] tracking-[-0.01em]">
            Everything in one place
          </Text>
          <Text className="text-ink-2 mt-2 text-[16px] leading-[24px]" style={{ maxWidth: 560 }}>
            Instead of a to-do app, a notes app and a pile of bookmarks, one notebook that knows how they fit together.
          </Text>
          <View className="mt-8" style={wide ? { flexDirection: "row", flexWrap: "wrap", columnGap: 48 } : undefined}>
            {FEATURES.map((f) => (
              <View key={f.title} className="border-line border-t py-5" style={wide ? { width: "46%" } : undefined}>
                <Text accessibilityRole="header" className="text-ink text-[17px] font-semibold">
                  {f.title}
                </Text>
                <Text className="text-ink-2 mt-1.5 text-[15px] leading-[23px]">{f.body}</Text>
              </View>
            ))}
          </View>
        </>,
        { paddingTop: wide ? 88 : 56 },
      )}

      {/* How your data is treated. */}
      {frame(
        <View className="border-line bg-surface rounded-[16px] border" style={{ padding: wide ? 36 : 22 }}>
          <Text accessibilityRole="header" className="text-ink font-serif text-[24px] font-bold leading-[30px]">
            Your notebook stays yours
          </Text>
          <View className="mt-4 gap-2.5">
            {TRUST.map((t) => (
              <View key={t} className="flex-row gap-3">
                <View className="bg-accent mt-[9px] h-1.5 w-1.5 rounded-full" />
                <Text className="text-ink-2 flex-1 text-[15px] leading-[23px]">{t}</Text>
              </View>
            ))}
          </View>
          <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link" className="mt-5 self-start">
            <Text className="text-accent text-[15px] font-semibold">Read the privacy policy</Text>
          </Pressable>
        </View>,
        { paddingTop: wide ? 72 : 48 },
      )}

      {/* The way in, once more, for whoever read this far. */}
      {frame(
        <View className="items-center" style={{ paddingVertical: wide ? 88 : 56 }}>
          <Text accessibilityRole="header" className="text-ink text-center font-serif text-[30px] font-bold leading-[36px] tracking-[-0.01em]">
            Start your notebook
          </Text>
          <Text className="text-ink-3 mt-2 text-center text-[15px]">Sign up with Apple, Google or email.</Text>
          <Pressable onPress={signUp} accessibilityRole="button" style={pressScale} className="bg-accent hover:opacity-90 mt-6 h-[50px] flex-row items-center gap-2 rounded-[12px] px-6">
            <Text className="text-on-accent text-[16px] font-semibold">Start for free</Text>
            <ArrowRight size={18} color={c.onAccent} strokeWidth={2.4} />
          </Pressable>
        </View>,
      )}

      {/* Footer */}
      <View className="border-line mt-auto border-t">
        {frame(
          <View className="gap-3 py-7" style={wide ? { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } : undefined}>
            <Text className="text-ink-3 text-[13px]">© {new Date().getFullYear()} Nox</Text>
            <View className="flex-row flex-wrap gap-x-5 gap-y-2">
              <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link">
                <Text className="text-ink-2 text-[13px] font-medium">Privacy</Text>
              </Pressable>
              <Pressable onPress={() => router.push("/terms")} accessibilityRole="link">
                <Text className="text-ink-2 text-[13px] font-medium">Terms</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL("mailto:hello@nox-app.in")} accessibilityRole="link">
                <Text className="text-ink-2 text-[13px] font-medium">hello@nox-app.in</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL(`mailto:${GRIEVANCE}`)} accessibilityRole="link">
                <Text className="text-ink-2 text-[13px] font-medium">Grievance officer</Text>
              </Pressable>
            </View>
          </View>,
        )}
      </View>
    </ScrollView>
  );
}
