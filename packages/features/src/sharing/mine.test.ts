import { describe, expect, test } from "bun:test";
import { isMine, isMyTask } from "./mine";

describe("isMine / isMyTask", () => {
  test("your rows, and rows not saved yet, are yours", () => {
    expect(isMine({ user_id: "me" }, "me")).toBe(true);
    expect(isMine({ user_id: "" }, "me")).toBe(true);
    expect(isMine({ user_id: "teammate" }, "me")).toBe(false);
  });
  test("a teammate's task counts as yours only when it's assigned to you", () => {
    expect(isMyTask({ user_id: "teammate", assignee_id: "me" }, "me")).toBe(true);
    expect(isMyTask({ user_id: "teammate", assignee_id: "other" }, "me")).toBe(false);
    expect(isMyTask({ user_id: "teammate", assignee_id: null }, "me")).toBe(false);
    expect(isMyTask({ user_id: "teammate" }, null)).toBe(false);
  });
});
