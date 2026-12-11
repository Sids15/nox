import { requireOptionalNativeModule } from "expo";

interface NoxWidgetNative {
  setSnapshot(json: string): boolean;
  clear(): boolean;
  /** Text or a link shared to Nox from another app, once; null when there's none. */
  takeSharedText?(): string | null;
  /** A picture shared to Nox, shrunk to JPEG base64, once; null when there's none. Newer builds only. */
  takeSharedImage?(): Promise<string | null>;
  /** A picked picture (content:// or file:// uri), shrunk to JPEG base64. Newer builds only. */
  readImage?(uri: string): Promise<string | null>;
  addListener?(event: "onShare", listener: (e: { text?: string; kind?: "image" }) => void): { remove(): void };
}

/** The Android widget and share bridge, or null where there's none (iOS, web, Expo Go). */
export const NoxWidget = requireOptionalNativeModule<NoxWidgetNative>("NoxWidget");
