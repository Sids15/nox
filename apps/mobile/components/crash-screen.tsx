import { useThemeColors } from "@nox/features";
import type { ErrorBoundaryProps } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";

/**
 * Shown when a page fails to draw. In a built app that error would otherwise close Nox ("Nox keeps
 * stopping"). It names the error so it can be reported. Colours are set directly: the theme's classes
 * may be part of what failed.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const c = useThemeColors();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, gap: 12 }}>
      <Text accessibilityRole="header" style={{ color: c.ink, fontSize: 20, fontWeight: "700" }}>
        This page ran into a problem
      </Text>
      <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22 }}>Your things are safe. If it keeps happening, send a screenshot of this to hello@nox-app.in.</Text>
      <Text selectable style={{ color: c.ink3, fontSize: 12, lineHeight: 18 }}>
        {`${error.name}: ${error.message}\n${(error.stack ?? "").split("\n").slice(1, 6).join("\n")}`}
      </Text>
      <Pressable onPress={() => void retry()} accessibilityRole="button" style={{ alignSelf: "flex-start", backgroundColor: c.accent, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 13 }}>
        <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: "600" }}>Try again</Text>
      </Pressable>
    </ScrollView>
  );
}
