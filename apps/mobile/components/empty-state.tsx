import { useThemeColors } from "@nox/features";
import { Plus, RotateCw, type LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { pressScale } from "./menu";

/**
 * The one empty / error state: a quiet icon on a chip circle, a title, one sentence, and at most one
 * action (the standard 44pt accent button). Used for first-run ("no data yet"), no-results, "all
 * sorted" and load-error cases on every page. The accent is kept for the action, not the picture.
 */
export function EmptyState({
  icon: Icon,
  title,
  subtitle,
  actionLabel,
  onAction,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Inside a page section rather than filling the page: less space above. */
  compact?: boolean;
}) {
  const c = useThemeColors();
  // Creating something gets a +; trying again after an error gets a reload arrow.
  const ActionIcon = actionLabel?.startsWith("Try") ? RotateCw : Plus;
  return (
    <View className={`items-center px-6 ${compact ? "py-10" : "pb-10 pt-16"}`}>
      <View className="bg-chip mb-4 h-14 w-14 items-center justify-center rounded-full">
        <Icon size={24} color={c.ink3} strokeWidth={2} />
      </View>
      <Text className="text-ink text-center text-[17px] font-semibold">{title}</Text>
      {subtitle ? <Text className="text-ink-3 mt-1.5 max-w-[340px] text-center text-[14px] leading-[20px]">{subtitle}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={pressScale}
          className="bg-accent hover:opacity-90 mt-5 h-[44px] flex-row items-center gap-1.5 rounded-[12px] px-5"
        >
          <ActionIcon size={16} color={c.onAccent} strokeWidth={2.4} />
          <Text className="text-on-accent text-[15px] font-semibold">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
