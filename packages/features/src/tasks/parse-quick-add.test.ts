import { describe, expect, test } from "bun:test";
import { parseQuickAdd } from "./parse-quick-add";

// Saturday, 14 Nov 2026.
const TODAY = "2026-11-14";
const p = (s: string) => parseQuickAdd(s, TODAY);

describe("parseQuickAdd — dates", () => {
  test("today / tomorrow / tmrw", () => {
    expect(p("Call mum today")).toMatchObject({ title: "Call mum", date: "2026-11-14" });
    expect(p("Call mum tomorrow")).toMatchObject({ title: "Call mum", date: "2026-11-15" });
    expect(p("tmrw pay rent")).toMatchObject({ title: "pay rent", date: "2026-11-15" });
  });

  test("weekday names go to the next occurrence, today included", () => {
    expect(p("Gym monday").date).toBe("2026-11-16");
    expect(p("Brunch saturday").date).toBe("2026-11-14");
    expect(p("Gym on fri").date).toBe("2026-11-20");
    expect(p("Review next wed").date).toBe("2026-11-18");
  });

  test("next week, in N days/weeks", () => {
    expect(p("Plan sprint next week").date).toBe("2026-11-16");
    expect(p("Renew in 3 days").date).toBe("2026-11-17");
    expect(p("Dentist in 2 weeks").date).toBe("2026-11-28");
  });

  test("month + day, either order, rolling into next year once passed", () => {
    expect(p("Party Nov 21").date).toBe("2026-11-21");
    expect(p("Party 21st November").date).toBe("2026-11-21");
    expect(p("Taxes march 3").date).toBe("2027-03-03");
    expect(p("Bad date feb 30").date).toBeUndefined();
  });

  test("tonight is 8 PM unless a time is given", () => {
    expect(p("Read tonight")).toMatchObject({ title: "Read", date: TODAY, time: "20:00" });
    expect(p("Read tonight at 10pm")).toMatchObject({ title: "Read", date: TODAY, time: "22:00" });
  });
});

describe("parseQuickAdd — times", () => {
  test("12-hour, 24-hour, noon", () => {
    expect(p("Call 6pm").time).toBe("18:00");
    expect(p("Call at 6:30 pm").time).toBe("18:30");
    expect(p("Call 9am").time).toBe("09:00");
    expect(p("Call 12am").time).toBe("00:00");
    expect(p("Standup at 09:15").time).toBe("09:15");
    expect(p("Lunch noon").time).toBe("12:00");
  });

  test("a time on its own does not invent a date", () => {
    expect(p("Call 6pm").date).toBeUndefined();
  });
});

describe("parseQuickAdd — priority and repeat", () => {
  test("priority shortcuts", () => {
    expect(p("Fix bug !high").priority).toBe("high");
    expect(p("Fix bug !1").priority).toBe("high");
    expect(p("Fix bug p2").priority).toBe("medium");
    expect(p("Fix bug !l").priority).toBe("low");
  });

  test("repeat rules anchor a date when none is given", () => {
    expect(p("Stretch daily")).toMatchObject({ title: "Stretch", repeat: { kind: "daily" }, date: TODAY });
    // Saturday → the next weekday is Monday.
    expect(p("Standup every weekday")).toMatchObject({ repeat: { kind: "weekdays" }, date: "2026-11-16" });
    expect(p("Bins every mon and thu")).toMatchObject({
      title: "Bins",
      repeat: { kind: "custom", weekdays: [1, 4] },
      date: "2026-11-16",
    });
  });
});

describe("parseQuickAdd — the whole line, and what it leaves alone", () => {
  test("everything at once", () => {
    const r = p("Call mum tomorrow at 6pm !high");
    expect(r).toMatchObject({ title: "Call mum", date: "2026-11-15", time: "18:00", priority: "high" });
    expect(r.matched.map((m) => m.field)).toEqual(["date", "time", "priority"]);
  });

  test("reports where each phrase sits, for in-place highlighting", () => {
    const input = "Call mum tomorrow at 6pm !high";
    const r = p(input);
    expect(r.matched.map((m) => input.slice(m.start, m.end))).toEqual(["tomorrow", "at 6pm", "!high"]);
  });

  test("plain titles pass through untouched", () => {
    expect(p("Buy milk")).toEqual({ title: "Buy milk", matched: [] });
  });

  test("whole words only, and common words that look like dates are left alone", () => {
    expect(p("Mondays are hard").date).toBeUndefined();
    expect(p("Buy sun cream").date).toBeUndefined();
    expect(p("Today's agenda").date).toBeUndefined();
    expect(p("Today's agenda").title).toBe("Today's agenda");
  });

  test("never parses a title down to nothing", () => {
    expect(p("Tomorrow")).toEqual({ title: "Tomorrow", matched: [] });
  });
});

describe("parseQuickAdd — length", () => {
  test("minutes and hours, with or without 'for'", () => {
    expect(p("call dentist thursday 3pm for 30 minutes")).toMatchObject({ title: "call dentist", date: "2026-11-19", time: "15:00", duration: 30 });
    expect(p("Review deck 45 min")).toMatchObject({ title: "Review deck", duration: 45 });
    expect(p("Gym for an hour")).toMatchObject({ title: "Gym", duration: 60 });
    expect(p("Walk half an hour")).toMatchObject({ title: "Walk", duration: 30 });
    expect(p("Write essay 1.5 hrs")).toMatchObject({ title: "Write essay", duration: 90 });
    expect(p("Deep work 1h 30m")).toMatchObject({ title: "Deep work", duration: 90 });
    expect(p("Study for 2 hours tomorrow")).toMatchObject({ title: "Study", date: "2026-11-15", duration: 120 });
  });

  test("'in 30 minutes' and out-of-range lengths are left alone", () => {
    expect(p("Leave in 30 minutes").duration).toBeUndefined();
    expect(p("Stretch 2 min").duration).toBeUndefined();
    expect(p("Fast for 30 hours").duration).toBeUndefined();
  });

  test("a length is highlighted like the other fields", () => {
    expect(p("Gym for an hour").matched).toEqual([{ field: "duration", text: "for an hour", start: 4, end: 15 }]);
  });
});

describe("parseQuickAdd — the way people say it", () => {
  // Friday, 4 Dec 2026, 3:30 in the afternoon.
  const at = (s: string, now = "15:30") => {
    const { title, date, time } = parseQuickAdd(s, "2026-12-04", now);
    return [title, date, time];
  };

  test("a date in any order, with 'the', 'of', 'for' or 'by'", () => {
    for (const d of ["8 dec", "dec 8", "8th dec", "on 8th dec", "for the 8th dec", "on the 8th of december", "by december 8th", "for 8th of Dec", "on the 8th", "on 8/12", "by 08-12-2026"])
      expect([d, ...at(`Pay rent ${d}`)]).toEqual([d, "Pay rent", "2026-12-08", undefined]);
    expect(at("on 8th dec to pay rent")).toEqual(["pay rent", "2026-12-08", undefined]);
    expect(at("Renew visa 3 march 2028")).toEqual(["Renew visa", "2028-03-03", undefined]);
    expect(at("Pay rent on the 2nd")[1]).toBe("2027-01-02");
  });

  test("relative days", () => {
    expect(at("Pay rent the day after tomorrow")).toEqual(["Pay rent", "2026-12-06", undefined]);
    expect(at("Send report by monday")).toEqual(["Send report", "2026-12-07", undefined]);
    expect(at("Clean the house this weekend")).toEqual(["Clean the house", "2026-12-05", undefined]);
  });

  test("a bare hour, and parts of the day", () => {
    expect(at("Call mum tomorrow at 6")).toEqual(["Call mum", "2026-12-05", "18:00"]);
    expect(at("Call mum at 6 tomorrow")).toEqual(["Call mum", "2026-12-05", "18:00"]);
    expect(at("Standup tomorrow at 9")).toEqual(["Standup", "2026-12-05", "09:00"]);
    expect(at("Call mum tomorrow morning")).toEqual(["Call mum", "2026-12-05", "09:00"]);
    expect(at("Run tomorrow morning at 6")).toEqual(["Run", "2026-12-05", "06:00"]);
    expect(at("Call Sam tomorrow at 7 in the evening")).toEqual(["Call Sam", "2026-12-05", "19:00"]);
    expect(at("Dinner tonight at 8")).toEqual(["Dinner", "2026-12-04", "20:00"]);
    // 9 AM has gone by: "at 9" today means tonight.
    expect(at("Call Sam today at 9")).toEqual(["Call Sam", "2026-12-04", "21:00"]);
    // With no day in the words it may be for another day (a calendar's), so it stays 9 AM.
    expect(at("Standup at 9")).toEqual(["Standup", undefined, "09:00"]);
  });

  test("in N minutes or hours, past midnight too", () => {
    expect(at("in 20 minutes to check the oven")).toEqual(["check the oven", "2026-12-04", "15:50"]);
    expect(at("Call back in an hour")).toEqual(["Call back", "2026-12-04", "16:30"]);
    expect(at("Take medicine in two hours", "23:00")).toEqual(["Take medicine", "2026-12-05", "01:00"]);
  });

  test("look-alikes stay in the title", () => {
    for (const s of ["Meet Sam on the 2nd floor", "Morning run", "Read the 3rd chapter", "Mix 1/2 cup sugar", "Support is 24/7", "Look at 3 flats", "Plan the weekend trip"])
      expect(parseQuickAdd(s, "2026-12-04", "15:30")).toEqual({ title: s, matched: [] });
  });
});
