// Geometry and colours of the dome: interlocking kites, ayah 1 at the centre
// top, spiralling outward clockwise.
export type Point = [number, number];
export type Rgb = [number, number, number];
export type Tile = [Point, Point, Point, Point]; // inner, right, outer, left

export const SIZE = 400; // radius; the centre is at 0,0
export const EMPTY: Rgb = [70, 84, 156];

/** Tiles per ring, rings, and leftovers, which become finials on the rim. */
export function layout(count: number): [number, number, number] {
  if (count < 12) return [count, 1, 0];
  let best: [number, number, number] = [count, 1, 0];
  let bestScore = Infinity;
  for (let perRing = 6; perRing <= 40; perRing++) {
    const rings = Math.floor(count / perRing);
    const left = count % perRing;
    if (!rings) continue;
    // Prefer no leftovers, then a balanced dome.
    const score = left * 0.15 + Math.abs(Math.log(perRing / (1.3 * Math.sqrt(count))));
    if (score < bestScore) {
      bestScore = score;
      best = [perRing, rings, left];
    }
  }
  return best;
}

const point = (radius: number, angle: number): Point => [
  radius * Math.sin(angle),
  -radius * Math.cos(angle),
];

export function buildTiles(count: number): { tiles: Tile[]; inner: number } {
  const [perRing, rings, left] = layout(count);
  const half = Math.PI / perRing;
  const growth = Math.min(1 + 1.15 * half, 8 ** (1 / (rings + 1)));
  const outer = SIZE * (left ? 0.93 : 1);
  const radii = Array.from({ length: rings + 2 }, (_, k) => outer * growth ** (k - rings - 1));
  const tiles: Tile[] = [];
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < perRing; i++) {
      const a = (2 * i + (k % 2)) * half;
      tiles.push([
        point(radii[k], a),
        point(radii[k + 1], a + half),
        point(radii[k + 2], a),
        point(radii[k + 1], a - half),
      ]);
    }
  }
  for (let i = 0; i < left; i++) {
    const a = (2 * Math.PI * i) / left;
    tiles.push([
      point(outer * 1.01, a),
      point(outer * 1.04, a + 0.03),
      point(outer * 1.075, a),
      point(outer * 1.04, a - 0.03),
    ]);
  }
  return { tiles, inner: radii[0] };
}

/** The eight-pointed star at the heart. */
export function star(inner: number): Point[] {
  const r = Math.min(inner * 0.82, 90);
  return Array.from({ length: 16 }, (_, i) => point(i % 2 ? r * 0.765 : r, (i * Math.PI) / 8));
}

type Hsv = [number, number, number];
const STOPS: Hsv[] = [
  [0.62, 0.72, 0.88], // lapis
  [0.5, 0.75, 0.82], // turquoise
  [0.41, 0.7, 0.72], // emerald
  [0.12, 0.68, 0.95], // gold
];

function toRgb([h, s, v]: Hsv): Rgb {
  const channel = (n: number) => {
    const k = (n + h * 6) % 6;
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [channel(5), channel(3), channel(1)];
}

const between = <T extends number[]>(a: T, b: T, f: number) =>
  a.map((x, i) => x + (b[i] - x) * f) as T;

/** Lapis at the heart, through turquoise and emerald, to gold at the rim. */
export function tileColor(index: number, count: number): Rgb {
  const t = (index / Math.max(count - 1, 1)) * (STOPS.length - 1);
  const i = Math.min(Math.floor(t), STOPS.length - 2);
  // The last blend is in RGB so emerald to gold skips the harsh greens.
  return i === 2
    ? between(toRgb(STOPS[2]), toRgb(STOPS[3]), t - i)
    : toRgb(between(STOPS[i], STOPS[i + 1], t - i));
}

export const mix = between<Rgb>;

export const shade = (color: Rgb, amount: number): Rgb =>
  mix(color, amount > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(amount));

export const css = (color: Rgb) => `rgb(${color.map(Math.round).join(" ")})`;
