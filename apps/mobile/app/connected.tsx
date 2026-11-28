import { useThemeColors } from "@nox/features";
import { useLocalSearchParams } from "expo-router";
import { CircleAlert, CircleCheck } from "lucide-react-native";
import { useEffect } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pressScale } from "../components/menu";

/**
 * Where the browser lands after connecting Google Calendar from the desktop app: says it worked and
 * that the tab can be closed (and tries to close it, which browsers allow only for tabs a script
 * opened). Public — the browser tab isn't signed in to Nox.
 */
export default function ConnectedScreen() {
  const c = useThemeColors();
  const { gcal } = useLocalSearchParams<{ gcal?: string }>();
  const ok = gcal === "connected";

  useEffect(() => {
    if (!ok || typeof window === "undefined") return;
    const t = setTimeout(() => window.close(), 1500);
    return () => clearTimeout(t);
  }, [ok]);

  return (
    <SafeAreaView className="bg-bg flex-1 items-center justify-center px-6">
      <View className="border-line bg-surface w-full max-w-[420px] items-center rounded-[18px] border px-6 py-8">
        {ok ? <CircleCheck size={40} color={c.accent} strokeWidth={2} /> : <CircleAlert size={40} color={c.high} strokeWidth={2} />}
        <Text className="text-ink mt-4 text-center text-[20px] font-semibold">{ok ? "Google Calendar is connected" : "Couldn't connect Google Calendar"}</Text>
        <Text className="text-ink-3 mt-2 text-center text-[14px] leading-[20px]">
          {ok ? "You can close this tab and go back to Nox." : "Close this tab and try Connect again from Nox's Settings."}
        </Text>
        <Pressable
          onPress={() => void Linking.openURL("nox://settings")}
          accessibilityRole="button"
          style={pressScale}
          className="bg-accent mt-6 h-[42px] items-center justify-center rounded-[12px] px-5"
        >
          <Text className="text-on-accent text-[15px] font-semibold">Open Nox</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
