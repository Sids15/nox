import { supabase } from "@nox/db";
import { PAYWALL_ON, PRO_FEATURES, proPrice, usePlan, useSessionStore, useThemeColors } from "@nox/features";
import { Check, ChevronLeft } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pressScale, TABULAR } from "../components/menu";
import { WithSidebar } from "../components/with-sidebar";
import { goBack } from "../lib/go-back";
import { useIsDesktop } from "../lib/use-responsive";

type Billing = "monthly" | "yearly";

/**
 * Nox Pro, before billing exists: what's free, what Pro adds, and the price. While the paywall is off
 * everything is open, and the buttons record which plan someone would choose (on their account, so
 * the count can be read in Supabase) — real demand, measured before charging anyone.
 */
export default function ProScreen() {
  const c = useThemeColors();
  const isDesktop = useIsDesktop();
  const plan = usePlan();
  const user = useSessionStore((s) => s.session?.user);
  const price = useMemo(() => {
    let tz: string | undefined;
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      tz = undefined;
    }
    return proPrice(tz, typeof navigator !== "undefined" ? navigator.language : undefined);
  }, []);
  const already = (user?.user_metadata as { pro_interest?: { billing?: Billing } } | undefined)?.pro_interest?.billing ?? null;
  const [chosen, setChosen] = useState<Billing | null>(already);
  const [saving, setSaving] = useState(false);

  const choose = async (billing: Billing) => {
    setSaving(true);
    setChosen(billing);
    await supabase.auth
      .updateUser({ data: { pro_interest: { billing, region: price.region, at: new Date().toISOString() } } })
      .catch(() => {});
    setSaving(false);
  };

  const option = (billing: Billing, title: string, amount: string, sub: string) => {
    const on = chosen === billing;
    return (
      <Pressable
        key={billing}
        onPress={() => void choose(billing)}
        disabled={saving}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        accessibilityLabel={`${title}: ${amount}, ${sub}`}
        style={pressScale}
        className={`flex-1 rounded-[14px] border px-4 py-3.5 ${on ? "border-accent bg-accent/[0.07]" : "border-line bg-surface"}`}
      >
        <Text className={`text-[13px] font-semibold ${on ? "text-accent" : "text-ink-3"}`}>{title}</Text>
        <Text style={TABULAR} className="text-ink mt-1 text-[24px] font-bold">
          {amount}
        </Text>
        <Text className="text-ink-3 mt-0.5 text-[12px]">{sub}</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="bg-bg flex-1" edges={["top"]}>
      <WithSidebar>
        <ScrollView contentContainerStyle={{ paddingBottom: 120, ...(isDesktop ? { paddingTop: 16 } : null) }}>
          <View className="px-screen" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
            <View className="flex-row items-center gap-2 pt-2">
              <Pressable onPress={() => goBack("/settings")} hitSlop={6} accessibilityRole="button" accessibilityLabel="Back" style={pressScale} className="hover:bg-chip -ml-2 h-[34px] w-[34px] items-center justify-center rounded-[10px]">
                <ChevronLeft size={20} color={c.ink2} strokeWidth={2.2} />
              </Pressable>
              <Text className="text-ink flex-1 font-serif text-[30px] font-bold tracking-[-0.01em]">Nox Pro</Text>
            </View>
            <Text className="text-ink-2 mt-1 text-[15px] leading-[22px]">
              {plan === "pro"
                ? "You're on Pro. Thank you for backing Nox."
                : PAYWALL_ON
                  ? "Your tasks, notes, ideas, links and spaces are free, always. Pro adds the parts that cost real money to run."
                  : "Everything is free while Nox is in beta. Your tasks, notes, ideas, links and spaces stay free for good; Pro will add the parts that cost real money to run."}
            </Text>

            <View className="border-line bg-surface mt-5 overflow-hidden rounded-[14px] border">
              <View className="border-line flex-row border-b px-4 py-2.5">
                <Text className="text-ink-3 flex-1 text-[12px] font-semibold">Feature</Text>
                <Text className="text-ink-3 w-[34%] text-[12px] font-semibold">Free</Text>
                <Text className="text-accent w-[34%] text-[12px] font-semibold">Pro</Text>
              </View>
              {PRO_FEATURES.map((f, i) => (
                <View key={f.key} className={`flex-row gap-2 px-4 py-3 ${i > 0 ? "border-line border-t" : ""}`}>
                  <Text className="text-ink flex-1 text-[14px] font-medium">{f.title}</Text>
                  <Text className="text-ink-3 w-[34%] text-[13px] leading-[18px]">{f.free}</Text>
                  <Text className="text-ink-2 w-[34%] text-[13px] leading-[18px]">{f.pro}</Text>
                </View>
              ))}
            </View>

            {plan !== "pro" ? (
              <>
                <Text className="text-ink mt-7 text-[17px] font-semibold">{chosen ? "Thanks — we'll tell you first" : "Would you pay for Pro?"}</Text>
                <Text className="text-ink-3 mt-0.5 text-[13px] leading-[19px]">
                  {chosen
                    ? "Nothing is charged now. When Pro launches you'll hear first, at this price. Change your pick any time."
                    : "Pick the one you'd choose. Nothing is charged — this tells us whether to build it."}
                </Text>
                <View className="mt-3 flex-row gap-2.5">
                  {option("monthly", "Monthly", price.monthly, "per month")}
                  {option("yearly", "Yearly", price.yearly, `per year · ${price.yearlyPerMonth}/mo`)}
                </View>
                {chosen ? (
                  <View className="mt-3 flex-row items-center gap-2">
                    <Check size={15} color={c.success} strokeWidth={2.6} />
                    <Text className="text-success text-[14px] font-semibold">Noted: {chosen === "monthly" ? price.monthly + " a month" : price.yearly + " a year"}</Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        </ScrollView>
      </WithSidebar>
    </SafeAreaView>
  );
}
