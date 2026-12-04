import { describe, expect, test } from "bun:test";
import { same } from "./same.ts";

describe("same", () => {
  test("equal secrets match; any difference, including length, doesn't", () => {
    expect(same("s3cret", "s3cret")).toBe(true);
    expect(same("s3cret", "s3creT")).toBe(false);
    expect(same("s3cret", "s3cret!")).toBe(false);
    expect(same("", "x")).toBe(false);
  });
});
