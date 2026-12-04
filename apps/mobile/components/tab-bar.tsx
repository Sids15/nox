import { usePrefs, useThemeColors } from "@nox/features";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { BlurView } from "expo-blur";
import {
  Bookmark,
  FileText,
  Layers,
  LayoutGrid,
  Lightbulb,
  SquareCheckBig,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withAlpha } from "../lib/color";
import { PlanSheet, useInboxCount } from "./plan-menu";
import { TABULAR } from "./menu";
import { TAB_BAR, tabBarBottom } from "./tab-bar-geometry";

/** Route name → icon + label. Order here is cosmetic; the actual order comes from Tabs.Screen. */
const TAB_META: Record<string, { label: string; Icon: LucideIcon }> = {
  index: { label: "Ideas", Icon: Lightbulb },
  notes: { label: "Notes", Icon: FileText },
  tasks: { label: "Tasks", Icon: SquareCheckBig },
  resources: { label: "Saved", Icon: Bookmark },
  spaces: { label: "Spaces", Icon: Layers },
};

/**
 * Floating pill tab bar (handoff): 62px tall, inset 20px sides / 32px bottom, translucent `tabbar`
 * fill + blur + 1px hairline. Active = accent, inactive = text3. Replaces the default tab bar; the
 * scene fills the full height behind it, so screens pad their own content.
 */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const theme = usePrefs((st) => st.theme);
  // Plan isn't a page: a labelled tab that opens Inbox, Brain dump, Plan my week and Focus as a sheet.
  const [planOpen, setPlanOpen] = useState(false);
  const inbox = useInboxCount();

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: TAB_BAR.side,
        right: TAB_BAR.side,
        bottom: tabBarBottom(insets.bottom),
        // Rounded like the bar itself, or the web draws the shadow as a square behind it.
        borderRadius: 31,
        shadowColor: "#1B2131",
        shadowOpacity: 0.14,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 12,
        // Android draws an elevation shadow only for a view with its own background.
        ...(Platform.OS === "android" ? { backgroundColor: c.surface } : null),
      }}
    >
      <BlurView intensity={18} tint={theme === "dark" ? "dark" : "light"} style={{ borderRadius: 31, overflow: "hidden" }}>
        <View
          className="border-line flex-row border"
          // Nearly opaque: at 86% the list underneath showed through and collided with the labels.
          style={{ height: TAB_BAR.height, borderRadius: TAB_BAR.height / 2, backgroundColor: withAlpha(c.surface, 0.97) }}
        >
          {state.routes.map((route, index) => {
            const meta = TAB_META[route.name];
            if (!meta) return null;
            const focused = state.index === index;
            const color = focused ? c.accent : c.ink3;

            const onPress = () => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={meta.label}
                className="flex-1 items-center justify-center"
              >
                <meta.Icon size={21} color={color} strokeWidth={2} />
                <Text style={{ color }} className="mt-[3px] text-[11px] font-semibold">
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setPlanOpen(true)}
            accessibilityRole="button"
            accessibilityState={{ expanded: planOpen }}
            accessibilityLabel={`Plan: Inbox${inbox ? ` (${inbox} to sort)` : ""}, Brain dump, Plan my week, Focus`}
            className="flex-1 items-center justify-center"
          >
            <View>
              <LayoutGrid size={21} color={planOpen ? c.accent : c.ink3} strokeWidth={2} />
              {inbox > 0 ? (
                <View
                  className="bg-accent absolute min-w-[16px] items-center rounded-full px-1"
                  style={{ top: -5, right: -10, borderWidth: 2, borderColor: c.surface }}
                >
                  <Text style={TABULAR} className="text-on-accent text-[11px] font-bold leading-[13px]">
                    {inbox > 9 ? "9+" : inbox}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={{ color: planOpen ? c.accent : c.ink3 }} className="mt-[3px] text-[11px] font-semibold">
              Plan
            </Text>
          </Pressable>
        </View>
      </BlurView>
      <PlanSheet visible={planOpen} onClose={() => setPlanOpen(false)} />
    </View>
  );
}
