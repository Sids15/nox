import { useThemeColors } from "@nox/features";
import { Plus } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pressScale } from "./menu";
import { TAB_BAR, tabBarTop } from "./tab-bar-geometry";

/** How far the list must move in one direction before the button reacts — ignores jitter. */
const SCROLL_SLOP = 8;
/** Near the top the button always shows, so a short list never loses it. */
const TOP_ZONE = 24;

/**
 * Hide-on-scroll-down / show-on-scroll-up for a floating button. Wire `onScroll` (with
 * `scrollEventThrottle={16}`) onto the list's ScrollView and pass `visible` to <Fab>.
 *
 * The floating + sits over the bottom of every list, so it permanently covered part of a row (and
 * the count badges on Tasks' Done/Upcoming groups). Getting out of the way while you read down a
 * list, and returning the moment you scroll back up, is the standard answer.
 */
export function useHideOnScroll() {
  const [visible, setVisible] = useState(true);
  const lastY = useRef(0);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastY.current;
    if (y <= TOP_ZONE) setVisible(true);
    else if (dy > SCROLL_SLOP) setVisible(false);
    else if (dy < -SCROLL_SLOP) setVisible(true);
    else return; // inside the slop: keep the reference point so slow scrolls still accumulate
    lastY.current = y;
  }, []);

  return { visible, onScroll };
}

/** Size of the button, and the gap it keeps above the tab bar (or the screen's bottom edge). */
const SIZE = 56;
const GAP = 14;

/**
 * The accent + floating over a list (phones). A circle, like the pill tab bar it sits above and like
 * iOS's own floating controls; its right edge lines up with the bar's, and it keeps the same gap above
 * the bar on every iPhone (the bar's position follows the home-indicator area, so a fixed offset
 * left it almost touching on some phones). `aboveTabBar={false}` on pages without a tab bar.
 */
export function Fab({
  onPress,
  label,
  aboveTabBar = true,
  visible = true,
}: {
  onPress: () => void;
  label: string;
  aboveTabBar?: boolean;
  visible?: boolean;
}) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const bottom = aboveTabBar ? tabBarTop(insets.bottom) + GAP : Math.max(insets.bottom, 16) + GAP;
  const offset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(offset, {
      // Slide fully below the screen edge, past the shadow.
      toValue: visible ? 0 : bottom + SIZE + 24,
      duration: 220,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [visible, bottom, offset]);

  return (
    <Animated.View
      pointerEvents={visible ? "box-none" : "none"}
      style={{
        position: "absolute",
        right: TAB_BAR.side,
        bottom,
        borderRadius: SIZE / 2,
        // The same soft ink shadow as the tab bar: it floats on the same layer, no colored glow.
        shadowColor: "#1B2131",
        shadowOpacity: 0.22,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 10,
        // Android draws an elevation shadow only for a view with its own background.
        ...(Platform.OS === "android" ? { backgroundColor: c.accent } : null),
        transform: [{ translateY: offset }],
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={8}
        style={pressScale}
        className="bg-accent hover:opacity-90 h-[56px] w-[56px] items-center justify-center rounded-full"
      >
        <Plus size={24} color={c.onAccent} strokeWidth={2.4} />
      </Pressable>
    </Animated.View>
  );
}
