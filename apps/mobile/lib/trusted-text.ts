/**
 * Text for Talk to Nox that came from Nox itself (Siri's "Add to Nox", through the App Group), as
 * opposed to a link anyone could send. Only trusted text is saved straight away; text from a link
 * just fills in the box, so a link can't add things to someone's account on a tap.
 */
let trusted: string | null = null;

/** Mark the text the next Talk to Nox opening carries as coming from Nox's own actions. */
export function trustText(text: string): void {
  trusted = text;
}

/** Whether `text` is the trusted text (once: asking again says no). */
export function takeTrusted(text: string): boolean {
  const ok = trusted !== null && trusted === text;
  trusted = null;
  return ok;
}
