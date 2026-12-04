import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";

/**
 * A bottom sheet: the dimmed backdrop fades in place while only the panel slides up from the bottom
 * edge (and back down on close). A plain Modal with animationType="slide" moves the whole screen,
 * backdrop included, so the dark layer visibly scrolled up with the sheet. Reduce Motion: a fade.
 *
 * `visible` drives it; on close the panel slides out first, then the modal unmounts.
 */
export function SheetModal({
  visible,
  onClose,
  children,
  backdropClassName = "bg-black/40",
  keyboard = false,
  style,
}: {
  visible: boolean;
  onClose: () => void;
  /** The panel itself (its background, corners and padding are the caller's). */
  children: ReactNode;
  backdropClassName?: string;
  /** Lift the panel above the keyboard (sheets with a text field). */
  keyboard?: boolean;
  /** Theme variables etc. for the modal's root (a Modal renders outside the app's tree). */
  style?: StyleProp<ViewStyle>;
}) {
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [still, setStill] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(1)).current; // 1 = off-screen below, 0 = in place

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      fade.setValue(0);
      slide.setValue(still ? 0 : 1);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(slide, { toValue: 0, duration: still ? 0 : 320, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(fade, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(slide, { toValue: still ? 0 : 1, duration: still ? 0 : 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted) return null;
  const Body = keyboard ? KeyboardAvoidingView : View;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Body
        style={[{ flex: 1, justifyContent: "flex-end" }, style]}
        {...(keyboard ? { behavior: Platform.OS === "ios" ? ("padding" as const) : undefined } : {})}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          <Pressable className={`absolute inset-0 ${backdropClassName}`} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={{
            opacity: still ? fade : 1,
            transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }],
          }}
        >
          {children}
        </Animated.View>
      </Body>
    </Modal>
  );
}
