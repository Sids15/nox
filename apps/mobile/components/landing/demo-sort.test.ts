import { describe, expect, test } from "bun:test";
import { sortThought } from "./demo-sort";

const TODAY = "2026-12-04"; // a Friday

describe("landing try-it box", () => {
  test("a reminder becomes a task for today with its time", () => {
    expect(sortThought("remind me to call mum at 6 pm", TODAY)).toMatchObject({
      kind: "task",
      title: "Call mum",
      date: TODAY,
      time: "18:00",
      reply: "Added for today at 6:00 PM.",
    });
  });

  test("a plain sentence with a day is a task on that day", () => {
    expect(sortThought("pay rent tomorrow", TODAY)).toMatchObject({ kind: "task", title: "Pay rent", date: "2026-12-05", time: null, reply: "Added for tomorrow." });
  });

  test("ideas, notes, links and questions go to their place", () => {
    expect(sortThought("idea: a podcast about first jobs", TODAY)?.kind).toBe("idea");
    expect(sortThought("note this: wifi password is on the fridge", TODAY)?.kind).toBe("note");
    expect(sortThought("save nox-app.in for later", TODAY)?.kind).toBe("link");
    expect(sortThought("when is the Goa trip?", TODAY)?.kind).toBe("question");
  });

  test("empty input and a bare keyword are not misfiled", () => {
    expect(sortThought("   ", TODAY)).toBeNull();
    expect(sortThought("idea", TODAY)).toMatchObject({ kind: "task", title: "Idea" });
  });
});
