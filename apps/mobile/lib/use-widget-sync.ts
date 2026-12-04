import { usePrefs, useThemeColors } from "@nox/features";
import { useEffect, useRef } from "react";
import { useWidgetSnapshot } from "../components/widget/use-widget-snapshot";

/**
 * Keeps a home-screen widget current: whenever what it would show changes (a task ticked, a setting
 * changed, the theme switched), the snapshot — the same JSON for Android and iPhone — goes to `write`.
 * Debounced, and skipped when nothing changed. `write` is null where there's no widget to update.
 * Mounted only while signed in.
 */
export function useWidgetSync(write: ((json: string) => void) | null): void {
  const snapshot = useWidgetSnapshot();
  const theme = usePrefs((s) => s.theme);
  const c = useThemeColors();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!write) return;
    // generatedAt changes every render; leave it out of the "did anything change" comparison.
    const { generatedAt: _g, ...stable } = snapshot;
    const key = JSON.stringify({ stable, theme, ink: c.ink, ink3: c.ink3, accent: c.accent });
    if (key === last.current) return;
    const t = setTimeout(() => {
      last.current = key;
      try {
        write(JSON.stringify({ ...snapshot, theme, colors: { ink: c.ink, ink3: c.ink3, accent: c.accent } }));
      } catch {
        // A widget that can't update keeps its last picture; never break the app over it.
      }
    }, 800);
    return () => clearTimeout(t);
  }, [write, snapshot, theme, c.ink, c.ink3, c.accent]);
}
