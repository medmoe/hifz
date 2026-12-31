export function microphoneProblem(e: unknown): string {
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return "The microphone is not allowed. Allow it for this page, then try again.";
  }
  return `The microphone could not be used: ${e instanceof Error ? e.message : String(e)}`;
}
