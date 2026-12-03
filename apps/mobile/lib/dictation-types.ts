/** Speech → text, the same shape on the web (dictation.web.ts) and in the phone app (dictation.ts). */
export interface Dictation {
  supported: boolean;
  listening: boolean;
  /** Words heard so far that aren't final yet. */
  interim: string;
  error: string | null;
  start: () => void;
  stop: () => void;
}
