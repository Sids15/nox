import { isTauri } from "@nox/db";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { useEffect } from "react";
import { useOpenFromOutside } from "./open-from-outside";

/** The iPhone widget, share extension and Siri actions don't exist on the web. */
export function useIosWidgetSync(): void {}
export function clearIosWidget(): void {}

/** `nox://assistant?text=…` → `/assistant?text=…`; anything else (sign-in links included) → null. */
export function assistantPath(url: string | null | undefined): string | null {
  if (!url?.startsWith("nox://assistant")) return null;
  const rest = url.slice("nox://assistant".length);
  return /^\/?(\?|$)/.test(rest) ? `/assistant${rest.replace(/^\//, "")}` : null;
}

/**
 * The Mac app's version of the same job: a `nox://assistant?text=…` link (from a Spotlight
 * shortcut, say) opens Talk to Nox with the text filled in. It isn't saved until you press Send,
 * because any website could open such a link. Waits until signed in, so a link that launched the
 * app isn't lost to the sign-in screen.
 */
const handled = new Set<string>(); // each link opens once: getCurrent() repeats the launch link, and a cold start sends it twice

export function useIosPendingRoute(signedIn: boolean): void {
  const open = useOpenFromOutside();
  useEffect(() => {
    if (!signedIn || !isTauri()) return;
    let cancelled = false;
    const go = (url: string | undefined) => {
      const path = assistantPath(url);
      if (!path || cancelled || handled.has(url!)) return;
      handled.add(url!);
      open(path);
    };
    void getCurrent().then((urls) => go(urls?.[0]));
    const unlisten = onOpenUrl((urls) => go(urls[0]));
    return () => {
      cancelled = true;
      void unlisten.then((fn) => fn());
    };
  }, [signedIn, open]);
}
