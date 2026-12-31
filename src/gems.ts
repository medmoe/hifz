// The gem that stands for a surah: its cut, colour, size and facets.
import { CUTS, FINE } from "./cuts";
import { EMPTY, mix, shade, type Rgb } from "./mosaic";
import { SURAHS } from "./surahs";

export const JEWELS: { name: string; color: Rgb }[] = [
  { name: "Ruby", color: [240, 72, 104] },
  { name: "Amber", color: [250, 150, 50] },
  { name: "Emerald", color: [38, 194, 129] },
  { name: "Turquoise", color: [44, 200, 214] },
  { name: "Sapphire", color: [74, 134, 255] },
  { name: "Amethyst", color: [170, 104, 246] },
  { name: "Rose", color: [250, 118, 190] },
];

export const jewelOf = (surah: number) => (surah * 3) % JEWELS.length;

/** Surahs from the shortest to the longest; of equal ones the last comes first. */
const BY_LENGTH = SURAHS.map((_, i) => i + 1).sort(
  (a, b) => SURAHS[a - 1].ayat - SURAHS[b - 1].ayat || b - a,
);
const PLACE = new Map(BY_LENGTH.map((surah, place) => [surah, place]));

/** Every surah has a shape of its own, finer for longer surahs. */
export const cutOf = (surah: number) => CUTS[PLACE.get(surah)!];

/** 0 for a simple stone, up to 3 for the ten longest surahs. */
export function grandeur(surah: number): number {
  const place = PLACE.get(surah)!;
  return place >= 104 ? 3 : place >= FINE ? 2 : place >= 38 ? 1 : 0;
}

/** Long surahs are bigger gems: 0.6 for 3 ayat up to 1 for Al-Baqara. */
export function gemScale(surah: number): number {
  const low = Math.log(3);
  return 0.6 + (0.4 * (Math.log(SURAHS[surah - 1].ayat) - low)) / (Math.log(286) - low);
}

/** Facets with colour: at least one once begun, all only when complete. */
export function litFacets(facets: number, memorized: number, ayat: number): number {
  if (!memorized) return 0;
  if (memorized >= ayat) return facets;
  return Math.min(facets - 1, Math.max(1, Math.floor((facets * memorized) / ayat)));
}

export function paintGem(surah: number, memorized: number, due: number) {
  const { facets } = cutOf(surah);
  const colors = [jewelOf(surah), jewelOf(surah) + 3].map((i) => JEWELS[i % JEWELS.length].color);
  const lit = litFacets(facets.length, memorized, SURAHS[surah - 1].ayat);
  const dust = memorized ? Math.min(0.55, due ? 0.25 + (0.3 * due) / memorized : 0) : 0;
  const bright = colors.map((c) => mix(c, [150, 150, 165], dust));
  // A hint of the colour to come, stronger in the finer gems.
  const stone = colors.map((c) => mix(EMPTY, c, 0.14 + 0.1 * grandeur(surah)));
  return facets.map(({ points, light, accent }, i) => ({
    points,
    color:
      i < lit ? shade(bright[+accent], light * 0.5) : shade(stone[+accent], light * 0.22),
  }));
}

// The first surah that begins in each juz. None begins in juz 2 or 5.
const FIRST_IN_JUZ = [
  1, 0, 3, 4, 0, 5, 6, 7, 8, 9, 10, 12, 13, 15, 17, 19, 21, 23, 26, 28, 30, 34, 37, 40, 42, 46, 52,
  58, 67, 78,
];
const KNOWN_AS: Record<number, string> = { 29: " (Tabarak)", 30: " (Amma)" };

/** The surahs that begin in each juz. Most people start with the short ones,
 * so the last juz comes first. */
export const JUZ: { title: string; surahs: number[] }[] = FIRST_IN_JUZ.flatMap((first, i) => {
  if (!first) return [];
  const juz = i + 1;
  const end = FIRST_IN_JUZ.slice(juz).find(Boolean) ?? 115;
  const title = FIRST_IN_JUZ[juz] === 0 ? `Juz ${juz}-${juz + 1}` : `Juz ${juz}`;
  const surahs = Array.from({ length: end - first }, (_, k) => end - 1 - k);
  return [{ title: title + (KNOWN_AS[juz] ?? ""), surahs }];
}).reverse();
