import { Pressable, Text, View } from "react-native";
import { pressScale } from "./menu";

/**
 * The button row at the foot of a small dialog: a quiet Cancel and the solid accent action, both
 * 44pt (the touch minimum) with the same radius and weight in every dialog.
 */
export function DialogActions({
  onCancel,
  onSubmit,
  submitLabel,
  disabled = false,
  cancelLabel = "Cancel",
}: {
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  disabled?: boolean;
  cancelLabel?: string;
}) {
  return (
    <View className="flex-row justify-end gap-2">
      <Pressable onPress={onCancel} accessibilityRole="button" style={pressScale} className="hover:bg-chip active:bg-chip h-[44px] justify-center rounded-[12px] px-4">
        <Text className="text-ink-2 text-[15px] font-semibold">{cancelLabel}</Text>
      </Pressable>
      <Pressable
        onPress={onSubmit}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        style={(st) => ({ ...pressScale(st), opacity: disabled ? 0.45 : 1 })}
        className="bg-accent hover:opacity-90 h-[44px] justify-center rounded-[12px] px-5"
      >
        <Text className="text-on-accent text-[15px] font-semibold">{submitLabel}</Text>
      </Pressable>
    </View>
  );
}
