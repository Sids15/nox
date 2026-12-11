import * as ImagePicker from "expo-image-picker";
import { NoxWidget } from "../modules/nox-widget";

/** A picture ready for Nox AI: base64 without the "data:" prefix. */
export interface Screenshot {
  base64: string;
  mime: string;
}

/** Below the server's 3 MB limit for a screenshot request. */
export const MAX_SCREENSHOT_CHARS = 2_800_000;

/**
 * Pick a screenshot or photo for "Screenshot → tasks". Null if cancelled. The Android app shrinks it
 * to 2,000 px and JPEG first (screenshots there are PNGs and photos are huge); an older Android build
 * without that, and iPhone, send the picker's own copy, JPEG-compressed on iPhone.
 */
export async function pickScreenshot(): Promise<Screenshot | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.6,
    base64: !NoxWidget?.readImage,
    allowsMultipleSelection: false,
  });
  const asset = res.canceled ? null : res.assets[0];
  if (!asset) return null;
  if (NoxWidget?.readImage) {
    const base64 = await NoxWidget.readImage(asset.uri);
    return base64 ? { base64, mime: "image/jpeg" } : null;
  }
  return asset.base64 ? { base64: asset.base64, mime: asset.mimeType ?? "image/jpeg" } : null;
}

/** A picture shared to Nox from another app (Android), held until the brain dump takes it. */
let pending: Screenshot | null = null;
export function holdSharedScreenshot(s: Screenshot): void {
  pending = s;
}
export function takeSharedScreenshot(): Screenshot | null {
  const s = pending;
  pending = null;
  return s;
}
