// Which word is being recited. Data: quran-align (CC BY 4.0), converted by
// scripts/build_timings.py.
import type { Voice } from "./session";

export type Timings = Record<Voice, number[][]>;

const loaded = new Map<number, Promise<Timings | null>>();

/** Null if unavailable: the app then simply does not highlight words. */
export function loadTimings(surah: number): Promise<Timings | null> {
  let timings = loaded.get(surah);
  if (!timings) {
    timings = fetch(`${import.meta.env.BASE_URL}timings/${surah}.json`)
      .then((response) => (response.ok ? (response.json() as Promise<Timings>) : null))
      .catch(() => null);
    loaded.set(surah, timings);
    void timings.then((t) => t ?? loaded.delete(surah)); // try again next time
  }
  return timings;
}

export type WordRange = [first: number, end: number];

/** The words being recited at this moment, or null during a pause. */
export function wordsAt(ayah: number[], ms: number): WordRange | null {
  // Going backwards finds the latest word that has started.
  for (let i = ayah.length - 4; i >= 0; i -= 4) {
    // Words are 10 ms apart, so allow a little to avoid flicker.
    if (ayah[i + 2] <= ms) return ms <= ayah[i + 3] + 20 ? [ayah[i], ayah[i + 1]] : null;
  }
  return null;
}

/** Free-standing pause marks take a place in the text but are not words. */
export const isWord = (token: string) => /[\u0621-\u064a\u0671]/.test(token);
