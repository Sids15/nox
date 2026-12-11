import { describe, expect, test } from "bun:test";
import { chaseAt, chaseMessage, waitingFor } from "./waiting";

describe("waiting on", () => {
  test("chase reminder is 10 AM three days later", () => {
    const d = chaseAt(new Date(2026, 11, 12, 18, 30));
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 11, 15, 10, 0]);
  });

  test("how long it's been waiting", () => {
    const now = new Date(2026, 11, 15, 9);
    expect(waitingFor(new Date(2026, 11, 15, 8).toISOString(), now)).toBe("since today");
    expect(waitingFor(new Date(2026, 11, 14, 23).toISOString(), now)).toBe("for 1 day");
    expect(waitingFor(new Date(2026, 11, 11, 10).toISOString(), now)).toBe("for 4 days");
  });

  test("the nudge uses their first name and the task", () => {
    expect(chaseMessage("Rahul Mehta", " Send the invoice ")).toBe("Hi Rahul, just checking in on “Send the invoice”. Any update?");
    expect(chaseMessage(" ", "X")).toBe("Hi there, just checking in on “X”. Any update?");
  });
});
