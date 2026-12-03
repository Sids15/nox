import { useEffect, useRef, useState } from "react";
import type { Dictation } from "./dictation-types";

export type { Dictation } from "./dictation-types";

// The Web Speech API isn't in TypeScript's DOM lib; describe the part we use.
interface SpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechEvent {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Safari (every browser on iPhone and iPad is Safari underneath) has its own recogniser with three
 * differences: in continuous mode it often never marks a phrase final, it only starts listening from
 * a tap (so it can't quietly restart after a pause), and it needs the system's Dictation turned on.
 */
function SAFARI_LIKE(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
}

const MESSAGES: Record<string, string> = {
  "not-allowed": "Nox needs microphone access to dictate. Allow it in your browser and try again.",
  "service-not-allowed": SAFARI_LIKE()
    ? "Turn on Dictation to talk to Nox: iPhone Settings → General → Keyboard → Enable Dictation."
    : "Dictation isn't available in this browser.",
  "no-speech": "Didn't catch anything. Try again a little closer to the mic.",
  network: "Dictation needs an internet connection in this browser.",
  "audio-capture": "No microphone was found.",
};

/**
 * Speech → text with the browser's recogniser (Chrome, Edge, Safari). Final phrases go to `onFinal`
 * as they're recognised; `interim` shows the words still being worked out. Keeps listening until
 * stopped — browsers end a session after a pause, so it restarts itself while active.
 *
 * Note: Chrome and Edge send the audio to their speech service to transcribe it; Safari can do it
 * on device. Nothing is recorded or stored by Nox.
 */
export function useDictation(onFinal: (text: string) => void): Dictation {
  const Ctor = recognitionCtor();
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const wanted = useRef(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  useEffect(
    () => () => {
      wanted.current = false;
      rec.current?.abort();
    },
    [],
  );

  const start = () => {
    if (!Ctor || listening) return;
    setError(null);
    const safari = SAFARI_LIKE();
    const r = new Ctor();
    r.lang = (typeof navigator !== "undefined" && navigator.language) || "en-US";
    // Safari: one phrase per tap — its continuous mode drops the final result.
    r.continuous = !safari;
    r.interimResults = true;
    // Words heard but not yet marked final. If the session ends without a final result (Safari often
    // does this), they're kept rather than lost.
    let pendingText = "";
    r.onresult = (e) => {
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        const text = res[0].transcript;
        if (res.isFinal) {
          const t = text.trim();
          if (t) onFinalRef.current(t);
          pending = "";
        } else pending += text;
      }
      pendingText = pending.trim();
      setInterim(pendingText);
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      if (e.error === "no-speech" && wanted.current) return; // keep listening through silence
      wanted.current = false;
      setError(MESSAGES[e.error] ?? "Dictation stopped unexpectedly.");
    };
    r.onend = () => {
      if (pendingText) {
        onFinalRef.current(pendingText);
        pendingText = "";
      }
      // Chrome and Edge end a session after a pause; carry on listening. Safari can't restart
      // without a tap, so it stops and the button goes back to Talk.
      if (wanted.current && !safari) {
        try {
          r.start();
          return;
        } catch {
          // fall through and stop
        }
      }
      setListening(false);
      setInterim("");
      rec.current = null;
    };
    rec.current = r;
    wanted.current = true;
    try {
      r.start();
      setListening(true);
    } catch {
      wanted.current = false;
      setError("Dictation couldn't start.");
    }
  };

  const stop = () => {
    wanted.current = false;
    rec.current?.stop();
  };

  return { supported: !!Ctor, listening, interim, error, start, stop };
}
