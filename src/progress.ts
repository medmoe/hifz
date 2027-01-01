// Which ayat are memorized, and when each was last reviewed.
const DAY = 24 * 60 * 60 * 1000;
export const INTERVALS = [7, 14, 30]; // days

export interface AyahRecord {
  memorized: boolean; // false is kept, so that undoing can sync
  reviewedAt: number;
  interval: number; // days until the tile starts to fade
  updatedAt: number;
}

export type Progress = Record<string, AyahRecord>;

/** Later than the entry it replaces, even if that came from a device whose
 * clock is ahead: the newest entry wins when devices sync. */
const after = (old: AyahRecord | undefined, now: number) =>
  Math.max(now, (old?.updatedAt ?? -1) + 1);

/** Two sets of entries put together, for each ayah the newest. */
export function newest(a: Progress, b: Progress): Progress {
  const result = { ...a };
  for (const [key, record] of Object.entries(b)) {
    if (!result[key] || result[key].updatedAt < record.updatedAt) result[key] = record;
  }
  return result;
}

export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

export function withMemorized(p: Progress, key: string, memorized: boolean, now: number): Progress {
  const updatedAt = after(p[key], now);
  return { ...p, [key]: { memorized, reviewedAt: now, interval: INTERVALS[0], updatedAt } };
}

/** Restores the tile. The interval only grows if the review was due, so that
 * tapping twice does not skip ahead. */
export function withReviewed(p: Progress, key: string, now: number): Progress {
  const record = p[key];
  if (!record?.memorized) return p;
  const interval = isDue(record, now)
    ? (INTERVALS.find((days) => days > record.interval) ?? INTERVALS.at(-1)!)
    : record.interval;
  return { ...p, [key]: { ...record, reviewedAt: now, interval, updatedAt: after(record, now) } };
}

/** Ayat recited completely from memory: a review of those already memorized. */
export const withRecited = (p: Progress, keys: string[], now: number): Progress =>
  keys.reduce(
    (q, key) => (q[key]?.memorized ? withReviewed(q, key, now) : withMemorized(q, key, true, now)),
    p,
  );

const overdueDays = (r: AyahRecord, now: number) => (now - r.reviewedAt) / DAY - r.interval;

export const isDue = (r: AyahRecord | undefined, now: number): boolean =>
  !!r?.memorized && overdueDays(r, now) >= 0;

export const daysUntilDue = (r: AyahRecord, now: number) =>
  Math.max(0, Math.ceil(-overdueDays(r, now)));

/** 0 is full colour. Visible at once when due, deepest three weeks later,
 * and never the whole way. */
export function fade(r: AyahRecord, now: number): number {
  return isDue(r, now) ? 0.25 + 0.45 * Math.min(1, overdueDays(r, now) / 21) : 0;
}

/** Surah number -> ayat due for review, in order. */
export function dueBySurah(p: Progress, now: number): Map<number, number[]> {
  const due = Object.entries(p)
    .filter(([, record]) => isDue(record, now))
    .map(([key]) => key.split(":").map(Number))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const result = new Map<number, number[]>();
  for (const [surah, ayah] of due) result.set(surah, [...(result.get(surah) ?? []), ayah]);
  return result;
}

export const countMemorized = (p: Progress, surah: number): number =>
  Object.entries(p).filter(([key, r]) => r.memorized && key.startsWith(`${surah}:`)).length;

export function loadProgress(storageKey: string): Progress {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Progress;
  } catch {
    return {};
  }
}

/** False if the browser refused to store it. */
export function saveProgress(storageKey: string, p: Progress): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
