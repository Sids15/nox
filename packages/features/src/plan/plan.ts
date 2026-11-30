/**
 * Nox Pro. The core — tasks, notes, ideas, links, spaces — is free for good. Pro covers what costs real
 * money to run or saves real time. While PAYWALL_ON is false (the beta), everything stays open and Pro
 * features only carry a label; flipping it on is the day billing (RevenueCat) is live.
 *
 * The plan is read from the account's app_metadata, which only the server (or the dashboard) can set:
 * a user can't make themselves Pro.
 */

export const PAYWALL_ON = false;

export type Plan = "free" | "pro";

export function planOf(appMetadata: unknown): Plan {
  return (appMetadata as { plan?: unknown } | null | undefined)?.plan === "pro" ? "pro" : "free";
}

/** Can this plan use a Pro feature? Always yes while the paywall is off. */
export const canUsePro = (plan: Plan): boolean => !PAYWALL_ON || plan === "pro";

export interface ProFeature {
  key: "assistant" | "ai" | "gcal" | "sharing" | "uploads";
  title: string;
  free: string;
  pro: string;
}

export const PRO_FEATURES: ProFeature[] = [
  { key: "assistant", title: "Nox assistant", free: "Commands like “note this” and “remind me to”", pro: "Plus AI for anything you say, any way you say it" },
  { key: "ai", title: "Nox AI", free: "40 requests a day", pro: "300 a day: plan your day, brief me, note help, Ask Nox" },
  { key: "gcal", title: "Google Calendar", free: "—", pro: "Two-way sync with your calendar" },
  { key: "sharing", title: "Shared spaces", free: "1 other person per space", pro: "Unlimited people, editors and viewers" },
  { key: "uploads", title: "Pictures & voice notes", free: "Up to 5 MB each", pro: "Up to 50 MB each" },
];

export interface ProPrice {
  region: "IN" | "GLOBAL";
  monthly: string;
  yearly: string;
  /** The yearly price per month, for "₹167/mo billed yearly". */
  yearlyPerMonth: string;
}

/** India gets India pricing (Todoist is ₹330/mo there); everyone else pays in dollars. */
export function proPrice(timeZone: string | undefined, locale: string | undefined): ProPrice {
  const india = timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta" || /-IN$/i.test(locale ?? "");
  return india
    ? { region: "IN", monthly: "₹199", yearly: "₹1,999", yearlyPerMonth: "₹167" }
    : { region: "GLOBAL", monthly: "$5", yearly: "$48", yearlyPerMonth: "$4" };
}
