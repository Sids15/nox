import { useThemeColors } from "@nox/features";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pressScale } from "../menu";

export interface LegalSection {
  heading: string;
  /** Paragraphs; a line starting with "• " is shown as a bullet. */
  body: string[];
}

/** A plain reading page for the Privacy Policy and Terms (public: no sign-in needed). */
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  const c = useThemeColors();
  return (
    <SafeAreaView className="bg-bg flex-1">
      <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>
        <View className="border-line border-b">
          <View className="px-screen h-[56px] flex-row items-center gap-2" style={{ maxWidth: 760, width: "100%", alignSelf: "center" }}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={pressScale}
              className="hover:bg-chip active:bg-chip -ml-2 h-[34px] w-[34px] items-center justify-center rounded-[10px]"
            >
              <ChevronLeft size={20} color={c.ink2} strokeWidth={2.2} />
            </Pressable>
            <Text className="text-ink font-serif text-[20px] font-bold tracking-[-0.01em]">Nox</Text>
          </View>
        </View>
        <View className="px-screen pt-10" style={{ maxWidth: 760, width: "100%", alignSelf: "center" }}>
          <Text className="text-ink font-serif text-[32px] font-bold tracking-[-0.015em]">{title}</Text>
          <Text className="text-ink-3 mt-1 text-[13px]">Last updated {updated}</Text>
          <Text className="text-ink-2 mt-6 text-[16px] leading-[26px]">{intro}</Text>
          {sections.map((s) => (
            <View key={s.heading} className="mt-8">
              <Text className="text-ink text-[20px] font-semibold">{s.heading}</Text>
              {s.body.map((p, i) =>
                p.startsWith("• ") ? (
                  <View key={i} className="mt-2 flex-row gap-2 pl-1">
                    <Text className="text-ink-3 text-[16px] leading-[26px]">•</Text>
                    <Text className="text-ink-2 flex-1 text-[16px] leading-[26px]">{p.slice(2)}</Text>
                  </View>
                ) : (
                  <Text key={i} className="text-ink-2 mt-3 text-[16px] leading-[26px]">
                    {p}
                  </Text>
                ),
              )}
            </View>
          ))}
          <Pressable onPress={() => void Linking.openURL(`mailto:${CONTACT}`)} accessibilityRole="link" className="mt-10">
            <Text className="text-accent text-[15px] font-semibold">Questions? {CONTACT}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Where people write to about privacy and these terms. */
export const CONTACT = "hello@nox-app.in";
/** The Grievance Officer (DPDP): complaints and requests to exercise your rights. */
export const GRIEVANCE = "grievance@nox-app.in";
