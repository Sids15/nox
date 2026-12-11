import { Redirect, useLocalSearchParams } from "expo-router";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Talk to Nox became the brain dump. Siri ("Talk to Nox", "Add to Nox"), both widgets' mic, the
 * Control Center button and Spotlight still open nox://assistant, so this passes their `text` and
 * `listen` on to /dump.
 */
export default function AssistantRedirect() {
  const p = useLocalSearchParams<{ text?: string; listen?: string }>();
  const text = one(p.text);
  const listen = one(p.listen);
  return <Redirect href={{ pathname: "/dump", params: { ...(text ? { text } : {}), ...(listen ? { listen } : {}) } }} />;
}
