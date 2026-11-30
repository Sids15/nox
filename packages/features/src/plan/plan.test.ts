import { describe, expect, it } from "bun:test";
import { canUsePro, PAYWALL_ON, planOf, proPrice } from "./plan";

describe("plan", () => {
  it("reads Pro only from app_metadata.plan", () => {
    expect(planOf({ plan: "pro" })).toBe("pro");
    expect(planOf({ plan: "PRO" })).toBe("free");
    expect(planOf(undefined)).toBe("free");
    expect(planOf({})).toBe("free");
  });

  it("keeps everything open while the paywall is off", () => {
    expect(PAYWALL_ON).toBe(false);
    expect(canUsePro("free")).toBe(true);
  });

  it("prices India in rupees and everyone else in dollars", () => {
    expect(proPrice("Asia/Kolkata", "en-GB").monthly).toBe("₹199");
    expect(proPrice("Europe/London", "en-IN").region).toBe("IN");
    expect(proPrice("America/New_York", "en-US")).toEqual({ region: "GLOBAL", monthly: "$5", yearly: "$48", yearlyPerMonth: "$4" });
  });
});
