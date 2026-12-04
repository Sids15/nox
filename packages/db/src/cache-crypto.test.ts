import { describe, expect, test } from "bun:test";
import { fromBase64, isSealed, open, seal, toBase64 } from "./cache-crypto";

const key = new Uint8Array(32).map((_, i) => i * 7);
const nonce = new Uint8Array(12).map((_, i) => 200 - i);

describe("cache crypto", () => {
  test("seals and opens back to the same text, including non-English text", () => {
    const text = JSON.stringify({ notes: ["gate code 4412", "नमस्ते", "🙂"] });
    const sealed = seal(key, nonce, text);
    expect(isSealed(sealed)).toBe(true);
    expect(sealed).not.toContain("4412");
    expect(open(key, sealed)).toBe(text);
  });

  test("a changed blob or the wrong key fails instead of reading back garbage", () => {
    const sealed = seal(key, nonce, "secret");
    const tampered = sealed.slice(0, -4) + (sealed.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect(() => open(key, tampered)).toThrow();
    expect(() => open(new Uint8Array(32), sealed)).toThrow();
  });

  test("an old, unencrypted cache is recognised as such", () => {
    expect(isSealed('{"clientState":{}}')).toBe(false);
  });

  test("base64 round-trips every length", () => {
    for (let n = 0; n < 40; n++) {
      const bytes = new Uint8Array(n).map((_, i) => (i * 37 + n) & 255);
      expect([...fromBase64(toBase64(bytes))]).toEqual([...bytes]);
    }
    expect(toBase64(new TextEncoder().encode("hi?"))).toBe(btoa("hi?"));
  });
});
