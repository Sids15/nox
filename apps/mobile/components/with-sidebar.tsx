import type { ReactNode } from "react";
import { View } from "react-native";
import { useIsDesktop } from "../lib/use-responsive";
import { Sidebar } from "./sidebar";

/** Keeps the sidebar beside a full-screen page on desktop (like a space or an open note); phones get the page alone. */
export function WithSidebar({ children }: { children: ReactNode }) {
  const isDesktop = useIsDesktop();
  if (!isDesktop) return <>{children}</>;
  return (
    <View className="flex-1 flex-row">
      <Sidebar />
      <View className="flex-1">{children}</View>
    </View>
  );
}
