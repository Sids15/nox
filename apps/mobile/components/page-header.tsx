import { useThemeColors } from "@nox/features";
import type { Href } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { goBack } from "../lib/go-back";
import { pressScale } from "./menu";

/** The one page-title style: Georgia, 30 on 36, bold, a hair tight. Tab pages, sub-pages and desktop. */
export const PAGE_TITLE = "text-ink font-serif text-[30px] font-bold leading-[36px] tracking-[-0.01em]";

/** Back to where you came from, or to `fallback` when the page was opened directly. 36pt, plus slop: 44. */
export function BackButton({ fallback, label = "Back" }: { fallback: Href; label?: string }) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={() => goBack(fallback)}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={pressScale}
      className="hover:bg-chip active:bg-chip -ml-2 h-9 w-9 items-center justify-center rounded-[10px]"
    >
      <ChevronLeft size={22} color={c.ink2} strokeWidth={2.2} />
    </Pressable>
  );
}

/**
 * The header of every page you go into (Inbox, Focus, Settings…): back, the serif title, an optional
 * quiet detail on the right (a count, today's minutes), and an optional one-line purpose under it.
 * Same edges, sizes and spacing on every one, so moving between them doesn't shift anything.
 */
export function SubPageHeader({ title, back, backLabel, right, intro }: { title: string; back: Href; backLabel?: string; right?: ReactNode; intro?: ReactNode }) {
  return (
    <View className="pt-2">
      <View className="flex-row items-center gap-1.5">
        <BackButton fallback={back} label={backLabel} />
        <Text numberOfLines={1} className={`${PAGE_TITLE} flex-1`} accessibilityRole="header">
          {title}
        </Text>
        {right ?? null}
      </View>
      {intro ? <Text className="text-ink-3 mt-1.5 text-[14px] leading-[20px]">{intro}</Text> : null}
    </View>
  );
}
