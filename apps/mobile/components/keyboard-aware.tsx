import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";

/**
 * Lifts a centred dialog above the on-screen keyboard on iPhone, so its text field and its buttons
 * stay visible while typing. Android's dialogs already resize for the keyboard, and on the web the
 * viewport does (lib/web-viewport.ts), so elsewhere it's just its children.
 */
export function KeyboardAware({ children }: { children: ReactNode }) {
  if (Platform.OS !== "ios") return <>{children}</>;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}
