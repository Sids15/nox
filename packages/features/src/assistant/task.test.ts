import { describe, expect, test } from "bun:test";
import { routeUtterance } from "./route";
import { assistantTask } from "./task";

const TODAY = "2026-12-04"; // a Friday
const NOW = "15:30";
/** The whole path a spoken sentence takes when no AI is needed. */
const say = (said: string) => {
  const { items, unsure } = routeUtterance(said);
  expect([said, unsure, items.length, items[0]?.kind]).toEqual([said, false, 1, "task"]);
  return assistantTask(items[0]!.text, said, TODAY, NOW);
};
const local = (s: string) => new Date(s).toISOString();

describe("assistantTask", () => {
  test("the 8th of December works however it's said, and sets the reminder", () => {
    for (const s of [
      "remind me to pay rent on 8th dec",
      "remind me to pay rent for the 8th of December",
      "remind me on 8th dec to pay rent",
      "remind me dec 8 pay rent",
      "set a reminder for 8th dec to pay rent",
      "set a reminder to pay rent on dec 8",
      "can you remind me to pay rent on 8 dec",
      "Hey Nox, please remind me to pay rent on the 8th",
    ])
      expect([s, say(s)]).toMatchObject([s, { title: "Pay rent", due_date: "2026-12-08", reminder_times: [local("2026-12-08T09:00:00")] }]);
  });

  test("a reminder fires at the time given", () => {
    expect(say("remind me to call mum tomorrow at 6")).toMatchObject({ title: "Call mum", due_time: "18:00", reminder_times: [local("2026-12-05T18:00:00")] });
    expect(say("remind me in 20 minutes to check the oven")).toMatchObject({ title: "Check the oven", reminder_times: [local("2026-12-04T15:50:00")] });
    // A time that has passed today means tomorrow.
    expect(say("remind me to stretch at 10am")).toMatchObject({ due_date: "2026-12-05", due_time: "10:00" });
  });

  test("repeats are kept; a plain task sets no reminder", () => {
    expect(say("remind me every day at 8pm to take medicine")).toMatchObject({ title: "Take medicine", repeat: "daily", due_time: "20:00" });
    // 8 AM has gone by today; tomorrow's copy still needs its reminder.
    expect(say("remind me every day at 8am to take medicine").reminder_times).toEqual([local("2026-12-04T08:00:00")]);
    expect(say("i need to pay rent tomorrow")).toMatchObject({ due_date: "2026-12-05", reminder_times: [] });
  });

  test("the words win over the AI's day, which fills gaps and is never in the past", () => {
    const ai = { title: "Dentist", date: "2025-12-08", time: "17:00" };
    expect(assistantTask("dentist 8th dec", "dentist 8th dec", TODAY, NOW, ai)).toMatchObject({ title: "Dentist", due_date: "2026-12-08", due_time: "17:00" });
    expect(assistantTask("dentist after diwali", "", TODAY, NOW, { title: "Dentist", date: "2025-12-08" }).due_date).toBeNull();
  });
});
