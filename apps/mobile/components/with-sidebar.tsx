import type { ReactNode } from "react";
import { View } from "react-native";
import { useIsDesktop } from "../lib/use-responsive";
import { Sidebar } from "./sidebar";
import { StatusBar } from "./status-bar";

/** Keeps the sidebar (and the status bar) around a full-screen page on desktop, like the main tabs; phones get the page alone. */
export function WithSidebar({ children }: { children: ReactNode }) {
  const isDesktop = useIsDesktop();
  if (!isDesktop) return <>{children}</>;
  return (
    <View className="flex-1 flex-row">
      <Sidebar />
      <View className="flex-1">
        <View className="flex-1">{children}</View>
        <StatusBar />
      </View>
    </View>
  );
}
