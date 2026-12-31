// The gem that stands for a surah: its cut, colour, size and facets.
import { EMPTY, mix, shade, type Point, type Rgb } from "./mosaic";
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

const regular = (n: number): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((2 * i + 1) * Math.PI) / n;
    return [Math.sin(a), -Math.cos(a)];
  });

const mirrored = (right: Point[]): Point[] => [
  ...right,
  ...right
    .filter(([x]) => x !== 0)
    .reverse()
    .map(([x, y]): Point => [-x, y]),
];

/** Outlines within a circle of radius 1, clockwise from the top. */
const CUTS: Point[][] = [
  regular(8),
  regular(6),
  mirrored([[0, -1], [0.42, -0.42], [0.7, 0.15], [0.62, 0.62], [0.28, 0.92]]), // drop
  mirrored([[0.5, -0.95], [0.78, -0.68], [0.78, 0.68], [0.5, 0.95]]), // emerald cut
  mirrored([[0, -1], [0.62, -0.5], [0.8, 0], [0.62, 0.5], [0, 1]]), // oval
];

const TABLE = 0.55; // the flat top, relative to the outline

const middle = (points: Point[]): Point => [
  points.reduce((sum, p) => sum + p[0], 0) / points.length,
  points.reduce((sum, p) => sum + p[1], 0) / points.length,
];

export interface Facet {
  points: Point[];
  light: number; // -1 dark to 1 bright, lit from the top left
}

/** Facets in the order they gain colour: the table first, then the rim. */
function cutFacets(outline: Point[]): Facet[] {
  const n = outline.length;
  const inner = outline.map(([x, y]): Point => [x * TABLE, y * TABLE]);
  const table: Point[][] = [];
  const rim: Point[][] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const edge = middle([outline[i], outline[j]]);
    table.push([[0, 0], inner[i], inner[j]]);
    rim.push([inner[i], outline[i], edge], [inner[i], edge, inner[j]], [inner[j], edge, outline[j]]);
  }
  return [...table, ...rim].map((points, i) => {
    const [x, y] = middle(points);
    return { points, light: -(x * 0.5 + y * 0.8) + (i % 2 ? 0.12 : -0.12) };
  });
}

const FACETS = CUTS.map(cutFacets);

export const gemOutline = (surah: number) => CUTS[surah % CUTS.length];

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
  const facets = FACETS[surah % FACETS.length];
  const { color } = JEWELS[jewelOf(surah)];
  const lit = litFacets(facets.length, memorized, SURAHS[surah - 1].ayat);
  const dust = memorized ? Math.min(0.55, due ? 0.25 + (0.3 * due) / memorized : 0) : 0;
  const bright = mix(color, [150, 150, 165], dust);
  const stone = mix(EMPTY, color, 0.14); // a hint of the colour to come
  return facets.map(({ points, light }, i) => ({
    points,
    color: i < lit ? shade(bright, light * 0.5) : shade(stone, light * 0.22),
  }));
}

/** Where to begin: Al-Faatiha and the short surahs, then backwards. */
const down = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => from - i);
export const COLLECTIONS: { title: string; surahs: number[] }[] = [
  { title: "Al-Faatiha and Juz Amma", surahs: [1, ...down(114, 78)] },
  { title: "Juz Tabarak", surahs: down(77, 67) },
  { title: "Juz 28", surahs: down(66, 58) },
  { title: "Surahs 57 to 36", surahs: down(57, 36) },
  { title: "Surahs 35 to 18", surahs: down(35, 18) },
  { title: "The long surahs", surahs: down(17, 2) },
];
