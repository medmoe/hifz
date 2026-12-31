// The Tanzil text, bundled verbatim with its copyright notice in
// public/quran-uthmani.txt. It must never be altered.
export type QuranText = Map<string, string>;

export function parseText(file: string): QuranText {
  const text: QuranText = new Map();
  for (const line of file.split("\n")) {
    const match = /^(\d+)\|(\d+)\|(.+)$/.exec(line);
    if (match) text.set(`${match[1]}:${match[2]}`, match[3]);
  }
  return text;
}

export async function loadText(): Promise<QuranText> {
  const response = await fetch(`${import.meta.env.BASE_URL}quran-uthmani.txt`);
  if (!response.ok) throw new Error(`text not available (${response.status})`);
  return parseText(await response.text());
}

/** Tanzil writes the basmala at the start of ayah 1. It is shown on its own
 * line, since it is not part of that ayah's recording. */
export function splitBasmala(surah: number, ayah: number, text: string): [string, string] {
  if (ayah !== 1 || surah === 1 || surah === 9) return ["", text];
  const words = text.split(" ");
  return [words.slice(0, 4).join(" "), words.slice(4).join(" ")];
}
