import { inboxItems, useThemeColors, useThemeVars } from "@nox/features";
import { router } from "expo-router";
import { CalendarClock, Inbox, LayoutGrid, Mic, Timer, type LucideIcon } from "lucide-react-native";
import { vars } from "nativewind";
import { useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePages } from "./brain/pages";
import { pressScale, TABULAR } from "./menu";
import { PlanWeekSheet } from "./tasks/plan-week-sheet";
import { useIsDesktop } from "../lib/use-responsive";

/**
 * Phones: the pages around your tasks — Inbox, Brain dump, Plan my week, Focus. The header button
 * (with the Inbox count on it) opens a sheet of four big tiles from the bottom, in reach of a thumb,
 * on every tab. Desktop has them in the sidebar.
 */
export function PlanMenu() {
  const c = useThemeColors();
  const themeVars = useThemeVars();
  const insets = useSafeAreaInsets();
  const pages = usePages();
  const inbox = useMemo(() => inboxItems(pages).length, [pages]);
  const [open, setOpen] = useState(false);
  const [planning, setPlanning] = useState(false);
  const isDesktop = useIsDesktop();

  const go = (path: string) => {
    setOpen(false);
    router.push(path as never);
  };

  // Desktop has these in the sidebar.
  if (isDesktop) return null;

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
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Plan and focus: Inbox${inbox ? ` (${inbox} to sort)` : ""}, Brain dump, Plan my week, Focus`}
        style={pressScale}
        className="hover:bg-chip h-[34px] flex-row items-center gap-1 rounded-[10px] px-2"
      >
        <LayoutGrid size={17} color={c.ink2} strokeWidth={2} />
        {inbox > 0 ? (
          <View className="bg-accent min-w-[18px] items-center rounded-full px-1">
            <Text style={TABULAR} className="text-on-accent text-[11px] font-bold">
              {inbox}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={[{ flex: 1 }, vars(themeVars)]}>
          <Pressable className="absolute inset-0 bg-black/40" onPress={() => setOpen(false)} accessibilityLabel="Close" />
          <View className="flex-1" pointerEvents="none" />
          <View
            className="bg-sheet rounded-t-[24px] px-4 pt-2.5"
            style={{ paddingBottom: Math.max(insets.bottom, 16) + 8, shadowColor: "#1B2131", shadowOpacity: 0.2, shadowRadius: 30, shadowOffset: { width: 0, height: -10 } }}
          >
            <View className="bg-ink-3 mb-3 h-1 w-9 self-center rounded-full opacity-40" />
            <Text className="text-ink mb-3 px-1 font-serif text-[20px] font-bold">Plan & focus</Text>
            <View className="gap-2.5">
              <View className="flex-row gap-2.5">
                {tile("Inbox", "Sort what you sent to Nox", Inbox, () => go("/inbox"), inbox)}
                {tile("Brain dump", "Say it all; Nox makes tasks", Mic, () => go("/dump"))}
              </View>
              <View className="flex-row gap-2.5">
                {tile("Plan my week", "Fit tasks into your free time", CalendarClock, () => {
                  setOpen(false);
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
