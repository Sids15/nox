import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cssToReactNativeRuntime } from "react-native-css-interop/dist/css-to-rn";

// Android closes the app when a text field's fontFamily is a list instead of one name.
test("headings get a single font name in the phone apps", () => {
  const css = readFileSync(join(import.meta.dir, "../global.css"), "utf8").replace(/@tailwind .*;/g, "");
  const { rules } = cssToReactNativeRuntime(css, {}) as { rules: Record<string, unknown> };
  const heading = JSON.stringify(rules["font-serif"]);
  expect(heading).toContain('"fontFamily":"System"');
  expect(heading).not.toContain("--nox-display");
});
