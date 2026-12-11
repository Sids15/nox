import { z } from "zod";
import { syncedRow, taskPriorityLevels } from "./common";

export const taskStatuses = ["pending", "complete", "carried_over"] as const;
export const repeatKinds = ["none", "daily", "weekly", "weekdays", "custom"] as const;

/** Config for `repeat = custom` (e.g. specific weekdays). Kept small on purpose. */
export const repeatConfig = z
  .object({
    weekdays: z.array(z.number().int().min(0).max(6)).optional(),
    interval: z.number().int().positive().optional(),
  })
  .nullable()
  .default(null);

export const task = syncedRow.extend({
  title: z.string().min(1).max(200),
  notes: z.string().max(2_000).nullable().default(null),
  due_date: z.string().date().nullable().default(null),
  due_time: z.string().nullable().default(null),
  /** How long it takes, in minutes (5–1440); null = not set. */
  duration_minutes: z.number().int().min(5).max(1440).nullable().optional(),
  reminder_times: z.array(z.string().datetime({ offset: true })).default([]),
  priority: z.enum(taskPriorityLevels).default("medium"),
  status: z.enum(taskStatuses).default("pending"),
  repeat: z.enum(repeatKinds).default("none"),
  repeat_config: repeatConfig,
  /** For carried-over / recurring occurrences: points at the originating template. */
  origin_task_id: z.string().uuid().nullable().default(null),
  sort_order: z.number().int().default(0),
  /** Streak tracking for recurring templates (see plan: split carryover model). */
  streak_count: z.number().int().nonnegative().default(0),
  longest_streak: z.number().int().nonnegative().default(0),
  last_completed_on: z.string().date().nullable().default(null),
  /** The space it belongs to (migration 0012), or null. */
  space_id: z.string().uuid().nullable().default(null),
  /** When it was finished (set by the database, migration 0017); null while open or on older databases. */
  completed_at: z.string().datetime({ offset: true }).nullable().optional(),
  /** Captured but not sorted yet: shown in the Inbox until given a day, a space or kept (migration 0015). */
  inbox: z.boolean().default(false),
  /** Who a shared-space task is for (migration 0022), or null. */
  assignee_id: z.string().uuid().nullable().optional(),
  /** Who it's stuck on, and since when (migration 0029); null when it isn't waiting on anyone. */
  waiting_on: z.string().min(1).max(80).nullable().optional(),
  waiting_since: z.string().datetime({ offset: true }).nullable().optional(),
});
export type Task = z.infer<typeof task>;

export const taskInput = task.pick({
  title: true,
  notes: true,
  due_date: true,
  due_time: true,
  duration_minutes: true,
  reminder_times: true,
  priority: true,
  repeat: true,
  repeat_config: true,
}).extend({
  space_id: z.string().uuid().nullable().optional(),
  inbox: z.boolean().optional(),
  assignee_id: z.string().uuid().nullable().optional(),
  waiting_on: z.string().min(1).max(80).nullable().optional(),
  waiting_since: z.string().datetime({ offset: true }).nullable().optional(),
});
export type TaskInput = z.infer<typeof taskInput>;
