import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";

/**
 * Keeps a page's or dialog's text field and buttons above the on-screen keyboard. Android needs it too:
 * Nox draws edge to edge there, so the window no longer shrinks for the keyboard. On the web the
 * viewport does (lib/web-viewport.ts), so there it's just its children. On a page, put it directly
 * inside the SafeAreaView: it measures from there.
 */
export function KeyboardAware({ children }: { children: ReactNode }) {
  if (Platform.OS === "web") return <>{children}</>;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}
