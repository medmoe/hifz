// What to play, in which order. Steps are worked out one at a time because a
// long cumulative session can have millions of them.
import { SURAHS } from "./surahs";

export type Voice = "abdul_basit" | "husary";
export const VOICES: Voice[] = ["abdul_basit", "husary"];
export const VOICE_NAMES: Record<Voice, string> = {
  abdul_basit: "Abdul Basit",
  husary: "Al-Husary",
};

export interface Settings {
  reciter: Voice | "both"; // both: one after the other
  surah: number;
  first: number;
  count: number; // how many ayat
  repeats: number; // passes over the range
  each: number; // times each ayah is played within a pass
  cumulative: boolean; // 1, then 1-2, then 1-2-3 ...
  silentTurn: boolean; // silence after each ayah to recite alone
}

export const MAX_REPEATS = 100;

export const DEFAULTS: Settings = {
  reciter: "both",
  surah: 112,
  first: 1,
  count: 4,
  repeats: 10,
  each: 1,
  cumulative: false,
  silentTurn: false,
};

/** One ayah, in each of the chosen voices. */
export interface Step {
  end: number; // last ayah of the current stage
  pass: number;
  ayah: number;
  rep: number;
}

const whole = (value: unknown, low: number, high: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(high, Math.max(low, Math.round(value)))
    : fallback;

/** Brings any stored or typed values within the limits of the surah. */
export function tidy(raw: Partial<Settings>): Settings {
  const surah = whole(raw.surah, 1, 114, DEFAULTS.surah);
  const ayat = SURAHS[surah - 1].ayat;
  const first = whole(raw.first, 1, ayat, 1);
  const rest = ayat - first + 1;
  return {
    reciter: VOICES.find((voice) => voice === raw.reciter) ?? "both",
    surah,
    first,
    count: whole(raw.count, 1, rest, rest),
    repeats: whole(raw.repeats, 1, MAX_REPEATS, DEFAULTS.repeats),
    each: whole(raw.each, 1, MAX_REPEATS, DEFAULTS.each),
    cumulative: raw.cumulative === true,
    silentTurn: raw.silentTurn === true,
  };
}

export const voicesOf = ({ reciter }: Settings): Voice[] =>
  reciter === "both" ? VOICES : [reciter];

/** Choosing a surah selects all of it. */
export const wholeSurah = (surah: number) => ({ surah, first: 1, count: SURAHS[surah - 1].ayat });

export const lastAyah = (s: Settings) => s.first + s.count - 1;

export function firstStep(s: Settings): Step {
  return { end: s.cumulative ? s.first : lastAyah(s), pass: 1, ayah: s.first, rep: 1 };
}

export function nextStep(s: Settings, at: Step): Step | null {
  if (at.rep < s.each) return { ...at, rep: at.rep + 1 };
  if (at.ayah < at.end) return { ...at, ayah: at.ayah + 1, rep: 1 };
  if (at.pass < s.repeats) return { ...at, pass: at.pass + 1, ayah: s.first, rep: 1 };
  if (at.end < lastAyah(s)) return { end: at.end + 1, pass: 1, ayah: s.first, rep: 1 };
  return null;
}

export function previousStep(s: Settings, at: Step): Step | null {
  if (at.rep > 1) return { ...at, rep: at.rep - 1 };
  if (at.ayah > s.first) return { ...at, ayah: at.ayah - 1, rep: s.each };
  if (at.pass > 1) return { ...at, pass: at.pass - 1, ayah: at.end, rep: s.each };
  if (s.cumulative && at.end > s.first) {
    return { end: at.end - 1, pass: s.repeats, ayah: at.end - 1, rep: s.each };
  }
  return null;
}

/** The first step of an ayah of the range, in the pass being played. In
 * cumulative mode an ayah that has not come up yet starts its own stage. */
export function stepForAyah(ayah: number, at: Step): Step {
  return ayah > at.end ? { end: ayah, pass: 1, ayah, rep: 1 } : { ...at, ayah, rep: 1 };
}

/** The ayah before or after this one, skipping its repetitions. */
export function neighbour(s: Settings, at: Step, direction: 1 | -1): Step | null {
  return direction > 0
    ? nextStep(s, { ...at, rep: s.each })
    : withFirstRep(previousStep(s, { ...at, rep: 1 }));
}

const withFirstRep = (step: Step | null) => step && { ...step, rep: 1 };

export const sameStep = (a: Step, b: Step) =>
  a.end === b.end && a.pass === b.pass && a.ayah === b.ayah && a.rep === b.rep;

export const samePass = (a: Step, b: Step) => a.end === b.end && a.pass === b.pass;

/** Full volume on the first pass, silent on the last. A single pass is audible.
 * Only when both recite: a reciter on his own is never faded. */
export function husaryGain(pass: number, passes: number): number {
  return passes < 2 ? 1 : Math.max(0, (passes - pass) / (passes - 1));
}
