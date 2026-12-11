import * as ImagePicker from "expo-image-picker";
import type { Screenshot } from "./screenshot";

export type { Screenshot } from "./screenshot";
export const MAX_SCREENSHOT_CHARS = 2_800_000;

const MAX_SIDE = 2000;

/** Web and the desktop apps: the picked picture, shrunk to 2,000 px and JPEG in a canvas. */
export async function pickScreenshot(): Promise<Screenshot | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: false });
  const asset = res.canceled ? null : res.assets[0];
  if (!asset) return null;
  const img = new Image();
  img.src = asset.uri;
  await img.decode();
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff"; // a see-through PNG would otherwise turn black as a JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.8);
  return { base64: url.slice(url.indexOf(",") + 1), mime: "image/jpeg" };
}

/** Sharing a picture into Nox exists only in the Android app. */
export function holdSharedScreenshot(_s: Screenshot): void {}
export function takeSharedScreenshot(): Screenshot | null {
  return null;
}
