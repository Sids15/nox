import { useEffect } from "react";
import { Platform } from "react-native";
import { NoxWidget } from "../modules/nox-widget";
import { useOpenFromOutside } from "./open-from-outside";
import { holdSharedScreenshot } from "./screenshot";
import { useWidgetSync } from "./use-widget-sync";

const writeAndroid = Platform.OS === "android" && NoxWidget ? (json: string) => void NoxWidget?.setSnapshot(json) : null;

/** Keeps the Android home-screen widget current (see useWidgetSync). Mounted only while signed in. */
export function useAndroidWidgetSync(): void {
  useWidgetSync(writeAndroid);
}

/** Signed out: the widget forgets the last account's tasks. */
export function clearAndroidWidget(): void {
  if (Platform.OS !== "android" || !NoxWidget) return;
  try {
    NoxWidget.clear();
  } catch {
    // nothing to clear
  }
}

/**
 * "Share to Nox" on Android: text or a link shared from another app opens "Add to Nox" with it
 * filled in, and a picture opens the brain dump, which reads it for tasks — on a cold start (once
 * signed in) and while the app is already open.
 */
export function useAndroidShare(signedIn: boolean): void {
  const openScreen = useOpenFromOutside();
  useEffect(() => {
    if (Platform.OS !== "android" || !signedIn || !NoxWidget?.takeSharedText) return;
    const take = async () => {
      const text = NoxWidget?.takeSharedText?.();
      if (text) return openScreen(`/add?text=${encodeURIComponent(text)}`);
      const image = await NoxWidget?.takeSharedImage?.().catch(() => null);
      if (image) {
        holdSharedScreenshot({ base64: image, mime: "image/jpeg" });
        openScreen("/dump?shot=1");
      }
    };
    // Let the first screen settle before opening the sheet over it.
    const t = setTimeout(() => void take(), 400);
    const sub = NoxWidget.addListener?.("onShare", () => void take());
    return () => {
      clearTimeout(t);
      sub?.remove();
    };
  }, [signedIn]);
}
