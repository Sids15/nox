import { describe, expect, test } from "bun:test";
import { takeTrusted, trustText } from "./trusted-text";

describe("trusted text", () => {
  test("only the text Nox handed over counts, and only once", () => {
    expect(takeTrusted("call mum")).toBe(false);
    trustText("call mum");
    expect(takeTrusted("buy a phone")).toBe(false); // a different text clears it
    expect(takeTrusted("call mum")).toBe(false);
    trustText("call mum");
    expect(takeTrusted("call mum")).toBe(true);
    expect(takeTrusted("call mum")).toBe(false);
  });
});
