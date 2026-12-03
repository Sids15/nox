import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import type { Dictation } from "./dictation-types";

export type { Dictation } from "./dictation-types";

/**
 * Speech → text in the phone app, with the phone's own recogniser (Apple's Speech framework on
 * iPhone, Google's on Android). The same hook as the web version (dictation.web.ts): final phrases
 * go to `onFinal`, `interim` shows the words still being worked out, and it listens until stopped.
 *
 * Privacy: when the phone can recognise speech on the device it's asked to (the audio never leaves
 * the phone); otherwise the phone's own service transcribes it. Nox never records or stores audio.
 */

// The recogniser is one per app, and its events reach every listener. Only the hook that started it
// handles them, so dictating into Talk to Nox doesn't also type into a task composer behind it.
let owner = 0;
let nextId = 1;

const MESSAGES: Record<string, string> = {
  "not-allowed": "Nox needs microphone and speech recognition access. Allow them in Settings → Nox.",
  "service-not-allowed":
    Platform.OS === "ios"
      ? "Turn on Dictation to talk to Nox: Settings → General → Keyboard → Enable Dictation."
      : "Speech recognition isn't available on this phone.",
  "language-not-supported": "Speech recognition doesn't support your phone's language yet.",
  "no-speech": "Didn't catch anything. Try again a little closer to the mic.",
  network: "Speech recognition needs an internet connection on this phone.",
  "audio-capture": "No microphone was found.",
  busy: "The microphone is in use by another app.",
};

export function useDictation(onFinal: (text: string) => void): Dictation {
  const id = useRef(0);
  if (!id.current) id.current = nextId++;
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  // Words heard but not yet final: kept if the session ends without a final result.
  const pending = useRef("");

  useEffect(() => {
    try {
      setSupported(ExpoSpeechRecognitionModule.isRecognitionAvailable());
    } catch {
      setSupported(false);
    }
    return () => {
      if (owner === id.current) {
        owner = 0;
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {
          // already stopped
        }
      }
    };
  }, []);

  const mine = () => owner === id.current;

  useSpeechRecognitionEvent("result", (e) => {
    if (!mine()) return;
    const text = (e.results[0]?.transcript ?? "").trim();
    if (e.isFinal) {
      pending.current = "";
      setInterim("");
      if (text) onFinalRef.current(text);
    } else {
      pending.current = text;
      setInterim(text);
    }
  });

  useSpeechRecognitionEvent("error", (e) => {
    if (!mine() || e.error === "aborted") return;
    setError(MESSAGES[e.error] ?? "Dictation stopped unexpectedly.");
  });

  useSpeechRecognitionEvent("end", () => {
    if (!mine()) return;
    if (pending.current) {
      onFinalRef.current(pending.current);
      pending.current = "";
    }
    owner = 0;
    setListening(false);
    setInterim("");
  });

  const start = () => {
    if (listening) return;
    setError(null);
    void (async () => {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setError(MESSAGES["not-allowed"]!);
        return;
      }
      let onDevice = false;
      try {
        onDevice = ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
      } catch {
        onDevice = false;
      }
      owner = id.current;
      pending.current = "";
      setListening(true);
      try {
        ExpoSpeechRecognitionModule.start({
          lang: Intl.DateTimeFormat().resolvedOptions().locale || "en-US",
          interimResults: true,
          // Native recognisers keep listening through pauses; the person taps Stop.
          continuous: true,
          addsPunctuation: true,
          requiresOnDeviceRecognition: onDevice,
        });
      } catch {
        owner = 0;
        setListening(false);
        setError("Dictation couldn't start.");
      }
    })();
  };

  const stop = () => {
    if (!mine()) return;
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      setListening(false);
    }
  };

  return { supported, listening, interim, error, start, stop };
}
