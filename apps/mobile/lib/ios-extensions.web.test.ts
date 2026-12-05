import { expect, mock, test } from "bun:test";

mock.module("@nox/db", () => ({ isTauri: () => false }));
mock.module("@tauri-apps/plugin-deep-link", () => ({ getCurrent: async () => null, onOpenUrl: async () => () => {} }));
mock.module("expo-router", () => ({ router: {}, usePathname: () => "/" }));
const { assistantPath } = await import("./ios-extensions.web");

test("a Spotlight link opens Talk to Nox with its text; other links don't", () => {
  expect(assistantPath("nox://assistant?text=call%20mum%206pm")).toBe("/assistant?text=call%20mum%206pm");
  expect(assistantPath("nox://assistant/?text=hi")).toBe("/assistant?text=hi");
  expect(assistantPath("nox://assistant")).toBe("/assistant");
  expect(assistantPath("nox://assistantx?text=hi")).toBeNull();
  expect(assistantPath("nox://auth-callback?code=abc")).toBeNull();
  expect(assistantPath(undefined)).toBeNull();
});
