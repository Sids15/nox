import { describe, expect, test } from "bun:test";
import type { Task } from "@nox/types";
import { pickNow } from "./what-now";

const TODAY = "2026-07-06";
const base: Task = {
  id: "t", user_id: "u", created_at: "2026-07-01T00:00:00Z", updated_at: "2026-07-01T00:00:00Z", deleted: false,
  title: "x", notes: null, due_date: TODAY, due_time: null, reminder_times: [], priority: "medium", status: "pending",
  repeat: "none", repeat_config: null, origin_task_id: null, sort_order: 0, streak_count: 0, longest_streak: 0,
  last_completed_on: null, space_id: null, inbox: false,
};
const mk = (o: Partial<Task>): Task => ({ ...base, ...o });
const at = (h: number, m = 0) => h * 60 + m;
const opts = { today: TODAY, nowMin: at(14, 20), busy: [[at(15), at(16)]] as [number, number][], skip: new Set<string>() };

describe("pickNow", () => {
  test("overdue beats due today, and the reason names the free time", () => {
    const p = pickNow([mk({ id: "today" }), mk({ id: "late", due_date: "2026-07-03" })], opts);
    expect(p?.task.id).toBe("late");
    expect(p?.reason).toBe("You've got 40 min before 3:00 PM. It's overdue.");
  });

  test("a task that fits the free time beats a longer one", () => {
    const p = pickNow([mk({ id: "long", duration_minutes: 120 }), mk({ id: "short", duration_minutes: 30 })], opts);
    expect(p?.task.id).toBe("short");
  });

  test("leaves out done, waiting, future, later-today, skipped and repeating templates", () => {
    const tasks = [
      mk({ id: "done", status: "complete" }),
      mk({ id: "wait", waiting_on: "Rahul" }),
      mk({ id: "tomorrow", due_date: "2026-07-07" }),
      mk({ id: "tonight", due_time: "20:00" }),
      mk({ id: "skip" }),
      mk({ id: "tpl", repeat: "daily" }),
    ];
    expect(pickNow(tasks, { ...opts, skip: new Set(["skip"]) })).toBeNull();
  });

  test("a timed task coming up is the end of the free time; one that slipped says so", () => {
    const p = pickNow([mk({ id: "slipped", due_time: "13:00" }), mk({ id: "soon", due_time: "14:50", priority: "low" })], { ...opts, busy: [] });
    expect(p?.task.id).toBe("slipped");
    expect(p?.reason).toBe("You've got 30 min before 2:50 PM. It was due at 1:00 PM.");
  });

  test("no calendar: just the why; undated tasks still count", () => {
    expect(pickNow([mk({ id: "a", due_date: null, priority: "high" })], { ...opts, busy: [] })?.reason).toBe("It's high priority.");
  });
});
