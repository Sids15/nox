import { inboxItems, useThemeColors, useThemeVars } from "@nox/features";
import { router } from "expo-router";
import { AudioLines, CalendarClock, ChevronRight, Inbox, Mic, Timer, type LucideIcon } from "lucide-react-native";
import { vars } from "nativewind";
import { useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePages } from "./brain/pages";
import { pressScale, TABULAR } from "./menu";
import { PlanWeekSheet } from "./tasks/plan-week-sheet";

/** How many things wait in the Inbox (the Plan tab shows it). */
export function useInboxCount(): number {
  const pages = usePages();
  return useMemo(() => inboxItems(pages).length, [pages]);
}

/**
 * Phones: the pages around your tasks — Inbox, Brain dump, Plan my week, Focus — as four big tiles in
 * a sheet from the bottom. Opened by the labelled Plan tab in the tab bar, so it's found by looking
 * where people look for places to go. Desktop has these in the sidebar.
 */
export function PlanSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useThemeColors();
  const themeVars = useThemeVars();
  const insets = useSafeAreaInsets();
  const inbox = useInboxCount();
  const [planning, setPlanning] = useState(false);

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  const tile = (title: string, line: string, Icon: LucideIcon, onPress: () => void, count = 0) => (
    <Pressable
      key={title}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}${count ? `, ${count} to sort` : ""}. ${line}`}
      style={pressScale}
      className="border-line bg-surface min-h-[112px] flex-1 rounded-[16px] border p-4"
    >
      <View className="flex-row items-center justify-between">
        {/* Ink on the quiet chip: the accent is for state (the Inbox count), not decoration. */}
        <View className="bg-chip h-10 w-10 items-center justify-center rounded-[11px]">
          <Icon size={19} color={c.ink2} strokeWidth={2} />
        </View>
        {count > 0 ? (
          <View className="bg-accent min-w-[22px] items-center rounded-full px-1.5 py-0.5">
            <Text style={TABULAR} className="text-on-accent text-[12px] font-bold">
              {count}
            </Text>
          </View>
        ) : null}
      </View>
      <Text className="text-ink mt-3 text-[16px] font-semibold">{title}</Text>
      <Text className="text-ink-3 mt-0.5 text-[13px] leading-[18px]">{line}</Text>
    </Pressable>
  );

  return (
    <>
      <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
        <View style={[{ flex: 1 }, vars(themeVars)]}>
          <Pressable className="absolute inset-0 bg-black/40" onPress={onClose} accessibilityLabel="Close" />
          <View className="flex-1" pointerEvents="none" />
          <View
            className="bg-sheet rounded-t-[24px] px-4 pt-2.5"
            style={{ paddingBottom: Math.max(insets.bottom, 16) + 8, shadowColor: "#1B2131", shadowOpacity: 0.2, shadowRadius: 30, shadowOffset: { width: 0, height: -10 } }}
          >
            <View className="bg-ink-3 mb-3 h-1 w-9 self-center rounded-full opacity-40" />
            <Text className="text-ink mb-3 px-1 font-serif text-[20px] font-bold">Plan & focus</Text>
            {/* The assistant leads: the quickest way to put anything into Nox. */}
            <Pressable
              onPress={() => go("/assistant")}
              accessibilityRole="button"
              accessibilityLabel="Talk to Nox: say it, and it's saved as a task, note, idea or link"
              style={pressScale}
              className="bg-accent mb-2.5 flex-row items-center gap-3 rounded-[16px] px-4 py-3.5"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.18)" }}>
                <AudioLines size={20} color={c.onAccent} strokeWidth={2} />
              </View>
              <View className="flex-1">
                <Text className="text-on-accent text-[16px] font-semibold">Talk to Nox</Text>
                <Text className="text-on-accent text-[13px]" style={{ opacity: 0.85 }}>
                  “Note this…”, “remind me to…”, or ask
                </Text>
              </View>
              <ChevronRight size={18} color={c.onAccent} strokeWidth={2} />
            </Pressable>
            <View className="gap-2.5">
              <View className="flex-row gap-2.5">
                {tile("Inbox", "Sort what came in", Inbox, () => go("/inbox"), inbox)}
                {tile("Brain dump", "Speak, get tasks", Mic, () => go("/dump"))}
              </View>
              <View className="flex-row gap-2.5">
                {tile("Plan my week", "Schedule your week", CalendarClock, () => {
                  onClose();
                  setPlanning(true);
                })}
                {tile("Focus", "A timer on one task", Timer, () => go("/focus"))}
              </View>
            </View>
          </View>
        </View>
      </Modal>
      <PlanWeekSheet visible={planning} onClose={() => setPlanning(false)} />
    </>
  );
}
