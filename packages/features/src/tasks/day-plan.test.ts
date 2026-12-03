import { describe, expect, test } from "bun:test";
import type { Task } from "@nox/types";
import { autoSchedule, checkPlan, findFreeSlot, layoutBlocks, minutesToTime, planWeek, tasksOnDay, timeToMinutes } from "./day-plan";

const MON = "2026-07-06"; // a Monday
const TUE = "2026-07-07";
const base: Task = {
  id: "t",
  user_id: "u",
  created_at: "2026-07-01T00:00:00Z",
  updated_at: "2026-07-01T00:00:00Z",
  deleted: false,
  title: "x",
  notes: null,
  due_date: MON,
  due_time: null,
  reminder_times: [],
  priority: "medium",
  status: "pending",
  repeat: "none",
  repeat_config: null,
  origin_task_id: null,
  sort_order: 0,
  streak_count: 0,
  longest_streak: 0,
  last_completed_on: null,
  space_id: null,
  inbox: false,
};
const mk = (o: Partial<Task>): Task => ({ ...base, ...o });
const ids = (r: { task: Task; projected: boolean }[]) => r.map((p) => `${p.task.id}${p.projected ? "*" : ""}`);

describe("tasksOnDay", () => {
  test("dated tasks, sorted by time with untimed last", () => {
    const tasks = [mk({ id: "a" }), mk({ id: "b", due_time: "09:00" }), mk({ id: "c", due_time: "07:30" }), mk({ id: "d", due_date: TUE })];
    expect(ids(tasksOnDay(tasks, MON, MON))).toEqual(["c", "b", "a"]);
  });

  test("undated tasks only show on today", () => {
    const tasks = [mk({ id: "u", due_date: null })];
    expect(ids(tasksOnDay(tasks, MON, MON))).toEqual(["u"]);
    expect(ids(tasksOnDay(tasks, TUE, MON))).toEqual([]);
  });

  test("projects a repeating task onto future days it occurs", () => {
    const daily = mk({ id: "r", repeat: "daily" });
    expect(ids(tasksOnDay([daily], TUE, MON))).toEqual(["r*"]);
    expect(ids(tasksOnDay([daily], MON, MON))).toEqual(["r"]); // its own anchor day: the real row
  });

  test("doesn't project when the occurrence already exists, nor onto past days", () => {
    const daily = mk({ id: "r", repeat: "daily" });
    const occ = mk({ id: "o", due_date: TUE, origin_task_id: "r" });
    expect(ids(tasksOnDay([daily, occ], TUE, MON))).toEqual(["o"]);
    expect(ids(tasksOnDay([mk({ id: "r", repeat: "daily", due_date: "2026-07-01" })], MON, TUE))).toEqual([]);
  });

  test("a deleted occurrence keeps its repeat from being projected back", () => {
    const daily = mk({ id: "r", repeat: "daily" });
    const gone = mk({ id: "o", due_date: TUE, origin_task_id: "r", deleted: true });
    expect(ids(tasksOnDay([daily, gone], TUE, MON))).toEqual([]);
  });

  test("a skipped (deleted, not in the list) occurrence isn't projected", () => {
    const daily = mk({ id: "r", repeat: "daily" });
    expect(ids(tasksOnDay([daily], TUE, MON, new Set([`r:${TUE}`])))).toEqual([]);
  });

  test("skips deleted tasks", () => {
    expect(ids(tasksOnDay([mk({ id: "x", deleted: true })], MON, MON))).toEqual([]);
  });
});

describe("time helpers", () => {
  test("round-trip", () => {
    expect(timeToMinutes("09:30")).toBe(570);
    expect(timeToMinutes("18:05:00")).toBe(1085);
    expect(minutesToTime(570)).toBe("09:30");
    expect(minutesToTime(-5)).toBe("00:00");
    expect(minutesToTime(2000)).toBe("23:59");
  });
});

describe("findFreeSlot / autoSchedule", () => {
  const day = (tasks: Task[]) => tasksOnDay(tasks, MON, MON);
  const opts = { dayStart: 9 * 60, dayEnd: 12 * 60 };

  test("first gap long enough, around busy tasks", () => {
    const busy = [mk({ id: "a", due_time: "09:00", duration_minutes: 60 }), mk({ id: "b", due_time: "10:30" })];
    expect(findFreeSlot(day(busy), 30, opts)).toBe("10:00");
    expect(findFreeSlot(day(busy), 60, opts)).toBe("11:00");
    expect(findFreeSlot(day(busy), 120, opts)).toBeNull();
  });

  test("respects notBefore and rounds up to the step", () => {
    expect(findFreeSlot([], 30, { ...opts, notBefore: 9 * 60 + 7 })).toBe("09:15");
  });

  test("ignores completed tasks", () => {
    const done = [mk({ id: "a", due_time: "09:00", duration_minutes: 120, status: "complete" })];
    expect(findFreeSlot(day(done), 30, opts)).toBe("09:00");
  });

  test("places high priority first and leaves out what doesn't fit", () => {
    const low = mk({ id: "low", priority: "low", duration_minutes: 60 });
    const high = mk({ id: "high", priority: "high", duration_minutes: 120 });
    const big = mk({ id: "big", duration_minutes: 180 });
    expect(autoSchedule([], [low, big, high], opts)).toEqual([
      { id: "high", time: "09:00" },
      { id: "low", time: "11:00" },
    ]);
  });
});

describe("checkPlan", () => {
  const opts = { dayStart: 9 * 60, dayEnd: 18 * 60, notBefore: 10 * 60 };
  const meeting = { task: mk({ id: "m", due_time: "11:00", duration_minutes: 60 }), projected: false };
  const a = mk({ id: "a" });
  const b = mk({ id: "b" });

  test("keeps good placements, sorted by time", () => {
    expect(
      checkPlan([meeting], [a, b], [
        { id: "b", start: "13:00", minutes: 30 },
        { id: "a", start: "10:00", minutes: 45 },
      ], opts),
    ).toEqual([
      { id: "a", time: "10:00", minutes: 45 },
      { id: "b", time: "13:00", minutes: 30 },
    ]);
  });

  test("a clash moves to the next free gap after the suggested time", () => {
    expect(
      checkPlan([meeting], [a, b], [
        { id: "a", start: "11:30", minutes: 30 }, // clashes with the meeting → 12:00
        { id: "b", start: "11:45", minutes: 30 }, // clashes with the meeting and the moved "a" → 12:30
      ], opts),
    ).toEqual([
      { id: "a", time: "12:00", minutes: 30 },
      { id: "b", time: "12:30", minutes: 30 },
    ]);
    // No gap before the day ends: left out.
    expect(checkPlan([meeting], [a], [{ id: "a", start: "11:00", minutes: 60 * 7 }], opts)).toEqual([]);
  });

  test("drops unknown ids, repeats, bad times and anything outside the hours", () => {
    expect(
      checkPlan([meeting], [a, b], [
        { id: "x", start: "14:00", minutes: 30 }, // not offered
        { id: "b", start: "09:30", minutes: 30 }, // before notBefore
        { id: "b", start: "17:45", minutes: 30 }, // runs past the day
        { id: "b", start: "25:00", minutes: 30 }, // not a time
        { id: "a", start: "14:00", minutes: 60 },
        { id: "a", start: "16:00", minutes: 30 }, // "a" already placed
      ], opts),
    ).toEqual([{ id: "a", time: "14:00", minutes: 60 }]);
  });
});

describe("planWeek", () => {
  const hours = { dayStart: 9 * 60, dayEnd: 12 * 60, nowMinute: 10 * 60 };
  const WED = "2026-07-08";

  test("overdue tasks go into today's first free gap after now", () => {
    const tasks = [mk({ id: "late", due_date: "2026-07-01" })];
    expect(planWeek(tasks, MON, hours).placed).toEqual([{ id: "late", day: MON, time: "10:00" }]);
  });

  test("works around what's already scheduled", () => {
    const tasks = [mk({ id: "meeting", due_time: "10:00", duration_minutes: 60 }), mk({ id: "late", due_date: "2026-07-01", duration_minutes: 30 })];
    expect(planWeek(tasks, MON, hours).placed).toEqual([{ id: "late", day: MON, time: "11:00" }]);
  });

  test("a task with a day stays on that day, even when today has room", () => {
    const tasks = [mk({ id: "wed", due_date: WED })];
    expect(planWeek(tasks, MON, hours).placed).toEqual([{ id: "wed", day: WED, time: "09:00" }]);
  });

  test("when today is full, overdue work spills into the next days", () => {
    const tasks = [
      mk({ id: "a", due_date: "2026-07-01", duration_minutes: 120 }),
      mk({ id: "b", due_date: "2026-07-01", duration_minutes: 120 }),
    ];
    expect(planWeek(tasks, MON, hours).placed).toEqual([
      { id: "a", day: MON, time: "10:00" },
      { id: "b", day: TUE, time: "09:00" },
    ]);
  });

  test("most urgent first: overdue, then priority", () => {
    const tasks = [
      mk({ id: "low-late", due_date: "2026-07-01", priority: "low", duration_minutes: 60 }),
      mk({ id: "high-today", due_date: MON, priority: "high", duration_minutes: 60 }),
      mk({ id: "high-late", due_date: "2026-07-02", priority: "high", duration_minutes: 60 }),
    ];
    const { placed, unplaced } = planWeek(tasks, MON, hours);
    expect(placed.map((p) => `${p.id}@${p.day} ${p.time}`)).toEqual([`high-late@${MON} 10:00`, `low-late@${MON} 11:00`]);
    // Today's own task can't move to another day, and today is now full.
    expect(unplaced).toEqual(["high-today"]);
  });

  test("tasks with no day are left alone unless asked for", () => {
    const tasks = [mk({ id: "someday", due_date: null })];
    expect(planWeek(tasks, MON, hours).placed).toEqual([]);
    expect(planWeek(tasks, MON, { ...hours, includeUndated: true }).placed).toEqual([{ id: "someday", day: MON, time: "10:00" }]);
  });

  test("calendar events count as busy", () => {
    const tasks = [mk({ id: "late", due_date: "2026-07-01" })];
    const r = planWeek(tasks, MON, { ...hours, busy: { [MON]: [[10 * 60, 11 * 60 + 30]] } });
    expect(r.placed).toEqual([{ id: "late", day: MON, time: "11:30" }]);
  });

  test("ignores timed, done, deleted and repeating-template tasks, and days past the window", () => {
    const tasks = [
      mk({ id: "timed", due_date: TUE, due_time: "09:00" }),
      mk({ id: "done", due_date: "2026-07-01", status: "complete" }),
      mk({ id: "gone", due_date: "2026-07-01", deleted: true }),
      mk({ id: "tpl", due_date: "2026-07-01", repeat: "daily", origin_task_id: null }),
      mk({ id: "far", due_date: "2026-08-01" }),
    ];
    expect(planWeek(tasks, MON, hours)).toEqual({ placed: [], unplaced: [] });
  });
});

describe("layoutBlocks", () => {
  const lanes = (r: { item: string; lane: number; lanes: number }[]) => r.map((b) => `${b.item}:${b.lane}/${b.lanes}`);

  test("blocks that don't overlap each get the full width", () => {
    expect(lanes(layoutBlocks([{ item: "a", start: 540, end: 600 }, { item: "b", start: 600, end: 660 }]))).toEqual(["a:0/1", "b:0/1"]);
  });

  test("a task over a calendar event: side by side", () => {
    expect(lanes(layoutBlocks([{ item: "task", start: 600, end: 630 }, { item: "meeting", start: 570, end: 660 }]))).toEqual(["meeting:0/2", "task:1/2"]);
  });

  test("a lane frees up once its block ends, within the same run", () => {
    expect(
      lanes(
        layoutBlocks([
          { item: "long", start: 540, end: 720 },
          { item: "x", start: 540, end: 600 },
          { item: "y", start: 600, end: 660 },
        ]),
      ),
    ).toEqual(["long:0/2", "x:1/2", "y:1/2"]);
  });
});

describe("extra busy time (calendar events)", () => {
  const opts = { dayStart: 540, dayEnd: 720, notBefore: 0 };
  test("quick plan works around events", () => {
    expect(autoSchedule([], [mk({ id: "a", duration_minutes: 30 })], { ...opts, extraBusy: [[540, 600]] })).toEqual([{ id: "a", time: "10:00" }]);
  });
  test("free slots and checked AI plans skip events too", () => {
    expect(findFreeSlot([], 30, { ...opts, extraBusy: [[540, 570]] })).toBe("09:30");
    expect(checkPlan([], [mk({ id: "a" })], [{ id: "a", start: "09:00", minutes: 30 }], { ...opts, extraBusy: [[540, 600]] })).toEqual([
      { id: "a", time: "10:00", minutes: 30 },
    ]);
  });
});
