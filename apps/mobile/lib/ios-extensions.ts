import { ExtensionStorage } from "@bacons/apple-targets";
import { usePrefs, useThemeColors } from "@nox/features";
import { router, type Href } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useWidgetSnapshot } from "../components/widget/use-widget-snapshot";
import { trustText } from "./trusted-text";

/** Shared with the iPhone widget, the share extension and the Siri actions (targets/). */
const APP_GROUP = "group.in.nox.app";
const storage = Platform.OS === "ios" ? new ExtensionStorage(APP_GROUP) : null;

/**
 * Keeps the iPhone widget current: whenever what it would show changes, the new snapshot goes to
 * the App Group and the widget redraws. The same snapshot as the Android widget. Debounced, and
 * skipped when nothing changed. Mounted only while signed in.
 */
export function useIosWidgetSync(): void {
  const snapshot = useWidgetSnapshot();
  const theme = usePrefs((s) => s.theme);
  const c = useThemeColors();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!storage) return;
    const { generatedAt: _g, ...stable } = snapshot;
    const key = JSON.stringify({ stable, theme, ink: c.ink, ink3: c.ink3, accent: c.accent });
    if (key === last.current) return;
    const t = setTimeout(() => {
      last.current = key;
      try {
        storage.set("snapshot", JSON.stringify({ ...snapshot, theme, colors: { ink: c.ink, ink3: c.ink3, accent: c.accent } }));
        ExtensionStorage.reloadWidget();
      } catch {
        // A widget that can't update keeps its last picture; never break the app over it.
      }
    }, 800);
    return () => clearTimeout(t);
  }, [snapshot, theme, c.ink, c.ink3, c.accent]);
}

/** Signed out: the widget forgets the last account's tasks. */
export function clearIosWidget(): void {
  if (!storage) return;
  try {
    storage.remove("snapshot");
    storage.remove("pendingRoute");
    ExtensionStorage.reloadWidget();
  } catch {
    // nothing to clear
  }
}

/** A place in the app handed over by Siri, a Shortcut, the Control Center button or Share to Nox. */
function takePendingRoute(): string | null {
  if (!storage) return null;
  try {
    const raw = storage.get("pendingRoute");
    if (!raw) return null;
    storage.remove("pendingRoute");
    const { url, at, ttl } = JSON.parse(raw) as { url?: unknown; at?: unknown; ttl?: unknown };
    if (typeof url !== "string" || !url.startsWith("nox://")) return null;
    if (typeof at !== "number" || typeof ttl !== "number" || Date.now() - at > ttl) return null;
    return `/${url.slice("nox://".length)}`;
  } catch {
    return null;
  }
}

/**
 * Opens what Siri, a Shortcut, the Control Center button or Share to Nox asked for, each time the
 * app comes to the front (and on a cold start, once signed in). A Siri action can write its request
 * a moment after the app opens, so it looks again shortly after.
 */
export function useIosPendingRoute(signedIn: boolean): void {
  useEffect(() => {
    if (!storage || !signedIn) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const check = () => {
      const path = takePendingRoute();
      if (!path) return;
      // Text from Siri's "Add to Nox" is saved straight away; the same text from a link is not.
      const text = new URLSearchParams(path.split("?")[1] ?? "").get("text");
      if (path.startsWith("/assistant") && text) trustText(text);
      router.push(path as Href);
    };
    const soon = () => {
      for (const ms of [400, 1200]) timers.push(setTimeout(check, ms));
    };
    soon();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") soon();
    });
    return () => {
      sub.remove();
      timers.forEach(clearTimeout);
    };
  }, [signedIn]);
}
