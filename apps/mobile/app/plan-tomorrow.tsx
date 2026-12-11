import { AiRepository } from "@nox/api";
import {
  checkPlan,
  eventsByDay,
  minutesToTime,
  tasksOnDay,
  timeToMinutes,
  useGoogleEvents,
  usePrefs,
  useSkippedOccurrences,
  useTasks,
  useThemeColors,
  useUpdateTask,
  type PlacedTask,
} from "@nox/features";
import type { Task } from "@nox/types";
import { addDays, formatTime12, todayKey } from "@nox/utils";
import { Sparkles } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pressScale, TABULAR } from "../components/menu";
import { SubPageHeader } from "../components/page-header";
import { anchorOf, rebaseReminders } from "../components/tasks/task-properties";
import { WithSidebar } from "../components/with-sidebar";
import { plural } from "../lib/confirm";
import { goBack } from "../lib/go-back";
import { useAiCall, useAiEnabled } from "../lib/use-ai";
import { useIsDesktop } from "../lib/use-responsive";

const BLOCK = 30;
const lengthOf = (t: Task) => t.duration_minutes || BLOCK;
const isTemplate = (t: Task) => t.repeat !== "none" && t.origin_task_id === null;

type Proposal = { summary: string; placed: (PlacedTask & { task: Task; reason: string })[]; skipped: { task: Task; reason: string }[] };

/**
 * Plan tomorrow: Nox AI lays out tomorrow from tomorrow's tasks without a time, what's overdue, and
 * (in the evening, or when you switch it on) what's left of today. It's fitted around tomorrow's
 * timed tasks and, on the device, your Google Calendar. Nothing moves until Schedule.
 */
export default function PlanTomorrowScreen() {
  const c = useThemeColors();
  const isDesktop = useIsDesktop();
  const aiOn = useAiEnabled();
  const today = todayKey();
  const day = addDays(today, 1);
  const { data: tasks = [] } = useTasks();
  const { data: skipped } = useSkippedOccurrences();
  const hours = usePrefs((s) => s.calendar);
  const events = useGoogleEvents(day, day);
  const updateTask = useUpdateTask();
  const plan = useAiCall(AiRepository.planDay);
  const [carryToday, setCarryToday] = useState(() => new Date().getHours() >= 17);
  const [proposal, setProposal] = useState<Proposal | null>(null);

  const onDay = useMemo(() => tasksOnDay(tasks, day, today, skipped).filter((p) => p.task.status !== "complete"), [tasks, day, today, skipped]);
  const offered = useMemo(() => {
    const open = (t: Task) => !t.deleted && t.status !== "complete" && !isTemplate(t) && !t.waiting_on;
    const tomorrow = onDay.filter((p) => !p.projected && !p.task.due_time && open(p.task)).map((p) => p.task);
    const overdue = tasks.filter((t) => open(t) && !!t.due_date && t.due_date < today);
    const left = carryToday ? tasks.filter((t) => open(t) && t.due_date === today) : [];
    return [...tomorrow, ...overdue, ...left];
  }, [onDay, tasks, today, carryToday]);

  const run = async () => {
    const moving = new Set(offered.map((t) => t.id));
    const planned = onDay.filter((p) => !moving.has(p.task.id));
    const dayStart = hours.startHour * 60;
    const dayEnd = hours.endHour * 60;
    setProposal(null);
    const res = await plan.run({
      date: day,
      notBefore: minutesToTime(dayStart),
      dayStart: minutesToTime(dayStart),
      dayEnd: minutesToTime(dayEnd),
      // Tomorrow's timed tasks. Google Calendar never goes to the AI: checkPlan moves clashes on the device.
      busy: planned
        .filter((p) => p.task.due_time)
        .map((p) => {
          const s = timeToMinutes(p.task.due_time!);
          return { title: p.task.title.slice(0, 80), start: minutesToTime(s), end: minutesToTime(s + lengthOf(p.task)) };
        }),
      tasks: offered.map((t) => ({
        id: t.id,
        title: t.title.slice(0, 120),
        priority: t.priority,
        ...(t.duration_minutes ? { minutes: t.duration_minutes } : {}),
        due: t.due_date,
        overdue: !!t.due_date && t.due_date <= today,
      })),
    });
    if (!res) return;
    const byId = new Map(offered.map((t) => [t.id, t]));
    const slots = res.slots.map((sl) => ({ ...sl, minutes: byId.get(sl.id)?.duration_minutes ?? sl.minutes }));
    const busy = (eventsByDay(events, [day]).get(day) ?? []).map((e) => [e.start, e.end] as [number, number]);
    const placed = checkPlan(planned, offered, slots, { dayStart, dayEnd, extraBusy: busy });
    const placedIds = new Set(placed.map((p) => p.id));
    setProposal({
      summary: res.summary,
      placed: placed.map((p) => ({ ...p, task: byId.get(p.id)!, reason: res.slots.find((sl) => sl.id === p.id)?.reason ?? "" })).sort((a, b) => a.time.localeCompare(b.time)),
      skipped: offered.filter((t) => !placedIds.has(t.id)).map((t) => ({ task: t, reason: res.skipped.find((sk) => sk.id === t.id)?.reason || "Didn't fit tomorrow" })),
    });
  };

  const apply = () => {
    if (!proposal) return;
    for (const p of proposal.placed) {
      const t = p.task;
      updateTask.mutate({
        id: t.id,
        patch: {
          due_date: day,
          due_time: p.time,
          ...(t.duration_minutes ? {} : { duration_minutes: p.minutes }),
          reminder_times: rebaseReminders(t.reminder_times, anchorOf(t.due_date, t.due_time), anchorOf(day, p.time)),
        },
      });
    }
    goBack("/tasks");
  };

  const n = offered.length;
  const canPlan = aiOn && n > 0 && !plan.busy;
  return (
    <SafeAreaView className="bg-bg flex-1" edges={["top"]}>
      <WithSidebar>
        <ScrollView contentContainerStyle={{ paddingBottom: 120, ...(isDesktop ? { paddingTop: 16 } : null) }}>
          <View className="px-screen" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
            <SubPageHeader
              title="Plan tomorrow"
              back="/tasks"
              intro={`Nox AI lays out tomorrow between ${formatTime12(minutesToTime(hours.startHour * 60))} and ${formatTime12(minutesToTime(hours.endHour * 60))}, around what already has a time and your calendar. Nothing moves until you tap Schedule.`}
            />

            {proposal === null ? (
              <>
                <View className="border-line bg-surface mt-4 flex-row items-center rounded-[12px] border px-3 py-2.5">
                  <Text className="text-ink flex-1 text-[15px]">Move what's left of today</Text>
                  <Switch value={carryToday} onValueChange={setCarryToday} accessibilityLabel="Move what's left of today to tomorrow" />
                </View>
                <Text className="text-ink-3 mt-3 text-[14px]">
                  {n === 0 ? "Nothing to plan: tomorrow's tasks already have times, and nothing is overdue." : `${plural(n, "task")} to fit in: tomorrow's without a time and overdue ones${carryToday ? ", plus today's unfinished" : ""}.`}
                </Text>
                {!aiOn ? <Text className="text-ink-3 mt-2 text-[13px]">Turn on Nox AI in Settings to plan tomorrow.</Text> : null}
                {plan.error ? <Text className="text-high mt-2 text-[13px]">{plan.error}</Text> : null}
                <Pressable
                  onPress={() => void run()}
                  disabled={!canPlan}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canPlan }}
                  style={pressScale}
                  className={`mt-5 h-[50px] flex-row items-center justify-center gap-2 rounded-[12px] ${canPlan ? "bg-accent" : "bg-chip"}`}
                >
                  <Sparkles size={16} color={canPlan ? c.onAccent : c.ink3} strokeWidth={2.2} />
                  <Text className={`text-[15px] font-semibold ${canPlan ? "text-on-accent" : "text-ink-3"}`}>{plan.busy ? "Planning…" : "Plan tomorrow"}</Text>
                </Pressable>
              </>
            ) : (
              <>
                {proposal.summary ? <Text className="text-ink-2 mt-4 text-[15px] leading-[22px]">{proposal.summary}</Text> : null}
                <View className="border-line bg-surface mt-3 rounded-[12px] border">
                  {proposal.placed.length === 0 ? <Text className="text-ink-3 px-3 py-3 text-[14px]">Nothing fitted. Try longer hours in Settings → Calendar.</Text> : null}
                  {proposal.placed.map((p, i) => (
                    <View key={p.id} className={`flex-row gap-3 px-3 py-2.5 ${i > 0 ? "border-line border-t" : ""}`}>
                      <Text style={[TABULAR, { width: 72 }]} className="text-ink-2 text-[14px] font-semibold">
                        {formatTime12(p.time)}
                      </Text>
                      <View className="flex-1">
                        <Text className="text-ink text-[15px]">{p.task.title}</Text>
                        {p.reason ? <Text className="text-ink-3 mt-0.5 text-[13px]">{p.reason}</Text> : null}
                      </View>
                    </View>
                  ))}
                </View>
                {proposal.skipped.length > 0 ? (
                  <>
                    <Text className="text-ink-3 mb-1.5 mt-4 text-[12px] font-semibold">Left out</Text>
                    {proposal.skipped.map((s) => (
                      <Text key={s.task.id} className="text-ink-3 text-[13px] leading-[20px]">
                        {s.task.title} · {s.reason}
                      </Text>
                    ))}
                  </>
                ) : null}
                <View className="mt-5 flex-row gap-2">
                  <Pressable onPress={() => setProposal(null)} accessibilityRole="button" className="hover:bg-chip active:bg-chip h-[50px] justify-center rounded-[12px] px-4">
                    <Text className="text-ink-2 text-[15px] font-semibold">Back</Text>
                  </Pressable>
                  <Pressable
                    onPress={apply}
                    disabled={proposal.placed.length === 0}
                    accessibilityRole="button"
                    style={pressScale}
                    className={`h-[50px] flex-1 items-center justify-center rounded-[12px] ${proposal.placed.length ? "bg-accent" : "bg-chip"}`}
                  >
                    <Text className={`text-[15px] font-semibold ${proposal.placed.length ? "text-on-accent" : "text-ink-3"}`}>Schedule {plural(proposal.placed.length, "task")}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </WithSidebar>
    </SafeAreaView>
  );
}
