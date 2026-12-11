import { describe, expect, it } from "bun:test";
import { bodyFits, MAX_IMAGE_BODY_BYTES, MAX_TEXT_BODY_BYTES, takeImage } from "./image";

const b64 = "A".repeat(400);

describe("takeImage", () => {
  it("accepts a base64 JPEG, PNG or WebP", () => {
    expect(takeImage({ image: b64, mime: "image/jpeg" })).toEqual({ mime: "image/jpeg", data: b64 });
    expect(takeImage({ image: b64, mime: "image/png" })?.mime).toBe("image/png");
    expect(takeImage({ image: b64, mime: "image/webp" })?.mime).toBe("image/webp");
  });

  it("refuses other types, data URLs, broken base64 and nothing", () => {
    expect(takeImage({ image: b64, mime: "image/svg+xml" })).toBeNull();
    expect(takeImage({ image: b64, mime: "text/html" })).toBeNull();
    expect(takeImage({ image: `data:image/png;base64,${b64}`, mime: "image/png" })).toBeNull();
    expect(takeImage({ image: `${b64}<script>`, mime: "image/png" })).toBeNull();
    expect(takeImage({ image: b64.slice(1), mime: "image/png" })).toBeNull();
    expect(takeImage({ image: "AAAA", mime: "image/png" })).toBeNull();
    expect(takeImage({ mime: "image/png" })).toBeNull();
    expect(takeImage(null)).toBeNull();
  });
});

describe("bodyFits", () => {
  it("lets only a screenshot be big", () => {
    expect(bodyFits("assistant", MAX_TEXT_BODY_BYTES)).toBe(true);
    expect(bodyFits("assistant", MAX_TEXT_BODY_BYTES + 1)).toBe(false);
    expect(bodyFits("read_screenshot", MAX_IMAGE_BODY_BYTES)).toBe(true);
    expect(bodyFits("read_screenshot", MAX_IMAGE_BODY_BYTES + 1)).toBe(false);
  });
});
