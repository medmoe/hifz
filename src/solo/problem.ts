import { text } from "../text";

export function microphoneProblem(e: unknown): string {
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return text().errors.microphoneDenied;
  }
  return text().errors.microphone(e instanceof Error ? e.message : String(e));
}
