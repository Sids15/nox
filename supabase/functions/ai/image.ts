// The picture sent with "read_screenshot": checked before anything else touches it.

/** Text actions stay small; only a screenshot may be bigger. */
export const MAX_TEXT_BODY_BYTES = 32 * 1024;
export const MAX_IMAGE_BODY_BYTES = 3 * 1024 * 1024;

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export interface Image {
  mime: string;
  data: string;
}

/** The image in a request's input, or null when it's missing, the wrong type or not base64. */
export function takeImage(input: unknown): Image | null {
  const i = input as { image?: unknown; mime?: unknown } | null;
  const data = typeof i?.image === "string" ? i.image : "";
  const mime = typeof i?.mime === "string" ? i.mime : "";
  if (!TYPES.has(mime) || data.length < 100 || data.length % 4 !== 0 || !BASE64.test(data)) return null;
  return { mime, data };
}

/** Whether a body of this size is allowed for this action. */
export function bodyFits(action: string, bytes: number): boolean {
  return bytes <= (action === "read_screenshot" ? MAX_IMAGE_BODY_BYTES : MAX_TEXT_BODY_BYTES);
}
