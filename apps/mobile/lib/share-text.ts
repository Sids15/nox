import { Platform, Share } from "react-native";

/**
 * Hand a message to the phone's share sheet (WhatsApp, SMS…). On the web: the browser's share sheet
 * where there is one, else the clipboard. Resolves to what happened, so the caller can say "Copied".
 */
export async function shareText(message: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (Platform.OS !== "web") {
      await Share.share({ message });
      return "shared";
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ text: message });
      return "shared";
    }
    await navigator.clipboard.writeText(message);
    return "copied";
  } catch {
    return "failed";
  }
}
