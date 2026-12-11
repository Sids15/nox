import { eventsByDay, pickNow, useGoogleEvents, useTasks, useThemeColors, useThemeVars, useToggleTask } from "@nox/features";
import { todayKey } from "@nox/utils";
import { router } from "expo-router";
import { Check, Target, Timer, X } from "lucide-react-native";
import { vars } from "nativewind";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { pressScale } from "../menu";

/**
 * "What should I do now?": one task, with why, instead of the whole list. Fitted to the time before
 * your next calendar event or timed task. "Not this one" moves to the next best; nothing is changed
 * until you start, finish or open the task.
 */
export function WhatNowSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useThemeColors();
  const themeVars = useThemeVars();
  const today = todayKey();
  const { data: tasks = [] } = useTasks();
  const events = useGoogleEvents(today, today);
  const toggle = useToggleTask();
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [nowMin, setNowMin] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setSkip(new Set());
    const d = new Date();
    setNowMin(d.getHours() * 60 + d.getMinutes());
  }, [visible]);

  const pick = useMemo(() => {
    const busy = (eventsByDay(events, [today]).get(today) ?? []).map((e) => [e.start, e.end] as [number, number]);
    return pickNow(tasks, { today, nowMin, busy, skip });
  }, [tasks, events, today, nowMin, skip]);

  if (!visible) return null;
  const go = (path: "/focus" | "/task") => {
    if (!pick) return;
    onClose();
    if (path === "/focus") router.push({ pathname: "/focus", params: { task: pick.task.id } });
    else router.push({ pathname: "/task/[id]", params: { id: pick.task.id } });
  };

  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent visible animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={vars(themeVars)} className="flex-1 items-center justify-center bg-black/50 px-6">
        <Pressable onPress={() => {}} className="border-line bg-elev rounded-card w-full max-w-[420px] border p-5">
          <View className="flex-row items-center gap-2">
            <Target size={16} color={c.accent} strokeWidth={2.2} />
            <Text className="text-ink-3 flex-1 text-[13px] font-semibold">Do this now</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" className="hover:bg-chip active:bg-chip h-7 w-7 items-center justify-center rounded-[8px]">
              <X size={16} color={c.ink3} strokeWidth={2} />
            </Pressable>
          </View>

          {pick ? (
            <>
              <Pressable onPress={() => go("/task")} accessibilityRole="link" className="mt-3">
                <Text className="text-ink font-serif text-[24px] font-bold leading-[31px] tracking-[-0.01em]">{pick.task.title}</Text>
              </Pressable>
              <Text className="text-ink-2 mt-2 text-[15px] leading-[22px]">{pick.reason}</Text>
              <View className="mt-5 flex-row gap-2">
                <Pressable onPress={() => go("/focus")} accessibilityRole="button" style={pressScale} className="bg-accent h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-[12px]">
                  <Timer size={16} color={c.onAccent} strokeWidth={2.2} />
                  <Text className="text-on-accent text-[15px] font-semibold">Start</Text>
                </Pressable>
                <Pressable
                  onPress={() => toggle.mutate({ id: pick.task.id, status: "complete" })}
                  accessibilityRole="button"
                  accessibilityLabel="Already done"
                  style={pressScale}
                  className="bg-chip h-[44px] w-[48px] items-center justify-center rounded-[12px]"
                >
                  <Check size={18} color={c.ink2} strokeWidth={2.4} />
                </Pressable>
              </View>
              <Pressable onPress={() => setSkip((s) => new Set(s).add(pick.task.id))} accessibilityRole="button" className="hover:bg-chip active:bg-chip mt-2 h-[40px] items-center justify-center rounded-[12px]">
                <Text className="text-ink-2 text-[14px] font-semibold">Not this one</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text className="text-ink mt-3 text-[20px] font-semibold">{skip.size > 0 ? "That's everything for now" : "Nothing to do right now"}</Text>
              <Text className="text-ink-3 mt-1.5 text-[14px] leading-[20px]">
                {skip.size > 0 ? "You've passed on every open task for today." : "No open tasks for today or before. Enjoy the break, or add one."}
              </Text>
              {skip.size > 0 ? (
                <Pressable onPress={() => setSkip(new Set())} accessibilityRole="button" className="hover:bg-chip active:bg-chip mt-4 h-[40px] items-center justify-center rounded-[12px]">
                  <Text className="text-ink-2 text-[14px] font-semibold">Start over</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
