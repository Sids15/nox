import { describe, expect, it } from "bun:test";
import { routeUtterance } from "./route";

describe("routeUtterance", () => {
  it("understands a note", () => {
    expect(routeUtterance("Note this the gate code is 4412")).toEqual({ items: [{ kind: "note", text: "The gate code is 4412" }], unsure: false });
    expect(routeUtterance("make a note that the wifi password is hunter2")).toEqual({ items: [{ kind: "note", text: "The wifi password is hunter2" }], unsure: false });
  });

  it("understands a task and keeps its day and time words for quick add", () => {
    expect(routeUtterance("remind me to call mum tomorrow at 6pm").items).toEqual([{ kind: "task", text: "Call mum tomorrow at 6pm" }]);
    expect(routeUtterance("I need to renew the passport").items).toEqual([{ kind: "task", text: "Renew the passport" }]);
  });

  it("understands an idea", () => {
    expect(routeUtterance("Idea: a widget that shows the next task").items).toEqual([{ kind: "idea", text: "A widget that shows the next task" }]);
    expect(routeUtterance("what if spaces had a cover photo").items).toEqual([{ kind: "idea", text: "Spaces had a cover photo" }]);
  });

  it("splits several commands in one sentence", () => {
    expect(routeUtterance("note the gate code is 4412 and remind me to call mum at 6 and also idea: a dark widget").items).toEqual([
      { kind: "note", text: "The gate code is 4412" },
      { kind: "task", text: "Call mum at 6" },
      { kind: "idea", text: "A dark widget" },
    ]);
  });

  it("doesn't treat 'idea' or 'task' inside a sentence as a command", () => {
    const r = routeUtterance("remind me to tell Sam it was a good idea");
    expect(r.items).toEqual([{ kind: "task", text: "Tell Sam it was a good idea" }]);
  });

  it("saves a link", () => {
    expect(routeUtterance("https://youtu.be/abc123").items).toEqual([{ kind: "link", text: "https://youtu.be/abc123" }]);
    expect(routeUtterance("save this link example.com/post").items).toEqual([{ kind: "link", text: "example.com/post" }]);
  });

  it("recognises a question", () => {
    expect(routeUtterance("What's due tomorrow?").items).toEqual([{ kind: "question", text: "What's due tomorrow?" }]);
    expect(routeUtterance("do I have anything on Friday").items[0]!.kind).toBe("question");
  });

  it("is unsure without a command phrase (the AI decides)", () => {
    const r = routeUtterance("dentist next week sometime");
    expect(r.unsure).toBe(true);
    expect(r.items).toEqual([{ kind: "task", text: "Dentist next week sometime" }]);
  });

  it("ignores empty input", () => {
    expect(routeUtterance("   ")).toEqual({ items: [], unsure: false });
  });
});
