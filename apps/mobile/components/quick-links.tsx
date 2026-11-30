import { inboxItems, useThemeColors } from "@nox/features";
import { router } from "expo-router";
import { AudioLines, CalendarClock, Inbox, Mic, Sparkles, Timer, type LucideIcon } from "lucide-react-native";
import { useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { usePages } from "./brain/pages";
import { pressScale, TABULAR } from "./menu";
import { PlanWeekSheet } from "./tasks/plan-week-sheet";

/**
 * Phones, under the week on Tasks: a row of shortcuts to the pages around your tasks — Brain dump,
 * Inbox, Focus and Plan my week — big enough to find and to tap, scrolling sideways.
 * (Desktop has them in the sidebar.) Brief me goes first when Nox AI is on.
 */
export function QuickLinks({ brief }: { brief?: { onPress: () => void; busy: boolean } }) {
  const c = useThemeColors();
  const pages = usePages();
  const inbox = useMemo(() => inboxItems(pages).length, [pages]);
  const [planning, setPlanning] = useState(false);

  const chip = (label: string, Icon: LucideIcon, onPress: () => void, badge?: ReactNode) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={pressScale}
      className="bg-chip h-[36px] flex-row items-center gap-1.5 rounded-pill px-3.5"
    >
      <Icon size={15} color={c.ink2} strokeWidth={2} />
      <Text className="text-ink-2 text-[14px] font-semibold">{label}</Text>
      {badge}
    </Pressable>
  );

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-3"
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
      >
        {brief ? (
          <Pressable
            onPress={brief.onPress}
            disabled={brief.busy}
            accessibilityRole="button"
            accessibilityLabel="Brief me: a few lines from Nox AI about your day"
            accessibilityState={{ busy: brief.busy }}
            style={pressScale}
            className="bg-accent/[0.12] h-[36px] flex-row items-center gap-1.5 rounded-pill px-3.5"
          >
            {brief.busy ? <ActivityIndicator size="small" color={c.accent} /> : <Sparkles size={15} color={c.accent} strokeWidth={2} />}
            <Text className="text-accent text-[14px] font-semibold">Brief me</Text>
          </Pressable>
        ) : null}
        {chip("Talk to Nox", AudioLines, () => router.push("/assistant"))}
        {chip("Brain dump", Mic, () => router.push("/dump"))}
        {chip(
          "Inbox",
          Inbox,
          () => router.push("/inbox"),
          inbox > 0 ? (
            <View className="bg-accent min-w-[18px] items-center rounded-full px-1">
              <Text style={TABULAR} className="text-on-accent text-[11px] font-bold">
                {inbox}
              </Text>
            </View>
          ) : null,
        )}
        {chip("Focus", Timer, () => router.push("/focus"))}
        {chip("Plan week", CalendarClock, () => setPlanning(true))}
      </ScrollView>
      <PlanWeekSheet visible={planning} onClose={() => setPlanning(false)} />
    </>
  );
}
