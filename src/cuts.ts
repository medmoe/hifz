// The outlines of the 114 gems, from the simplest to the finest, and how they
// are divided into facets.
import type { Point } from "./mosaic";

/** A corner, and how far the edge after it bulges out (or in, below zero),
 * relative to its length. */
type Corner = [x: number, y: number, bulge?: number];

const at = (radius: number, turn: number, bulge = 0): Corner => [
  radius * Math.sin(2 * Math.PI * turn),
  -radius * Math.cos(2 * Math.PI * turn),
  bulge,
];
const times = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));

/** n equal sides, flat or curved, on a side or on a point. */
const sides = (n: number, bulge = 0, pointed = false) =>
  times(n, (i) => at(1, (i + (pointed ? 0 : 0.5)) / n, bulge));
/** n points, with the notches between them at this radius. */
const star = (n: number, notch: number, bulge = 0) =>
  times(2 * n, (i) => at(i % 2 ? notch : 1, i / (2 * n), bulge));
/** n round petals. */
const petals = (n: number, notch: number, bulge: number) =>
  times(n, (i) => at(notch, (i + 0.5) / n, bulge));
/** n long points with n short ones between them. */
const twoStars = (n: number, short: number, notch: number, bulge = 0) =>
  times(4 * n, (i) => at([1, notch, short, notch][i % 4], i / (4 * n), bulge));
/** n pointed petals with n small round ones between them. */
const blossom = (n: number, notch: number, point: number, round: number) =>
  times(3 * n, (i) => {
    const turn = Math.floor(i / 3) / n;
    if (i % 3 === 0) return at(1, turn, point);
    if (i % 3 === 1) return at(notch, turn + 0.3 / n, round);
    return at(notch, turn + 0.7 / n, point);
  });
const stretch = (corners: Corner[], x: number, y = 1): Corner[] =>
  corners.map(([cx, cy, bulge]) => [cx * x, cy * y, bulge]);
/** Pulls the corners into another overall form. */
const formed = (form: (turn: number) => number) => (corners: Corner[]): Corner[] =>
  corners.map(([x, y, bulge]) => {
    const by = form(Math.atan2(x, -y));
    return [x * by, y * by, bulge];
  });
const pear = formed((a) => 0.72 + 0.28 * ((1 + Math.cos(a)) / 2) ** 3);
const triangular = formed((a) => 0.87 + 0.13 * Math.cos(3 * a));
const square = formed((a) => 0.89 - 0.11 * Math.cos(4 * a));
/** The right half, from the top down; the left half mirrors it. */
const mirrored = (right: Corner[]): Corner[] => {
  const last = right.length - 1;
  const left: Corner[] = [];
  const closed = right[last][0] === 0;
  for (let i = closed ? last - 1 : last; i >= 0; i--) {
    const [x, y] = right[i];
    if (x === 0) continue;
    left.push([-x, y, right[i - 1]?.[2] ?? 0]);
  }
  return [...right, ...left];
};

// Sorted: each surah takes the cut at its place among all surahs by length.
const CORNERS: Corner[][] = [
  // Small stones with one clear shape
  mirrored([[0, -1, 0.12], [0.62, 0.3, 0.25], [0, 0.95]]), // drop
  sides(4, 0, true), // diamond
  sides(3, 0.12, true), // trillion
  sides(4), // square
  sides(5, 0, true),
  mirrored([[0, -0.6, 0.35], [0.85, -0.35, 0.18], [0, 0.95]]), // heart
  sides(6),
  mirrored([[0, -1, 0.1], [0.5, 0, 0.1], [0, 1]]), // marquise
  mirrored([[0.6, -0.8], [0.9, -0.3], [0, 0.95]]), // brilliant, from the side
  sides(4, 0.14), // cushion
  mirrored([[0, -1], [0.62, -0.3], [0, 1]]), // kite
  mirrored([[0.72, -0.85, 0.06], [0.72, 0.15, 0.12], [0, 1]]), // shield
  stretch(sides(8), 0.68), // tall octagon
  mirrored([[0, -1, 0.14], [0.7, -0.25], [0.7, 0.85]]), // arch
  stretch(sides(6, 0, true), 0.62), // tall hexagon
  sides(4, -0.13), // hollow square
  mirrored([[0.42, -0.8], [0.95, 0.75]]), // trapeze
  star(5, 0.62),
  petals(5, 0.7, 0.3),
  stretch(sides(4), 0.72, 1.3), // baguette
  mirrored([[0, -1, -0.12], [0.8, 0.2, 0.32], [0, 0.85]]), // flame
  sides(7, 0, true),
  mirrored([[0.35, -0.95], [0.75, -0.45], [0.45, 0.95]]), // tapered
  stretch(sides(6), 1, 0.7), // wide hexagon
  mirrored([[0, -0.75, 0.2], [0.95, 0.15, 0.1], [0.5, 0.75]]), // dome
  petals(3, 0.55, 0.42), // trefoil
  mirrored([[0, -1], [0.45, -0.6], [0.45, 0.6], [0, 1]]), // crystal
  star(5, 0.5, 0.08),
  sides(5, 0.16),
  mirrored([[0.3, -1], [0.3, -0.75], [0.8, -0.3], [0.55, 0.65], [0.25, 0.95]]), // lantern
  star(4, 0.62, 0.1),
  stretch(petals(6, 0.72, 0.28), 0.75),
  mirrored([[0, -1, 0.1], [0.5, -0.35, 0.2], [0.8, 0.35, 0.25], [0, 0.9]]), // pear
  stretch(sides(10), 1, 0.66), // wide decagon
  mirrored([[0, -0.95, -0.1], [0.55, -0.45, 0.12], [0.85, 0.3], [0.4, 0.85]]), // onion dome
  star(6, 0.78),
  mirrored([[0.5, -0.9], [0.95, -0.35], [0.7, 0.35], [0, 0.95]]), // crest
  pear(star(7, 0.75)),

  // Flowers and stars
  stretch(petals(6, 0.74, 0.3), 1, 0.74),
  star(8, 0.765), // two squares
  petals(5, 0.42, 0.62),
  pear(petals(5, 0.75, 0.3)),
  star(6, 0.66, 0.12),
  triangular(petals(6, 0.8, 0.3)),
  star(8, 0.6),
  stretch(star(8, 0.7), 0.72),
  star(7, 0.55, 0.06),
  square(petals(8, 0.82, 0.34)),
  star(6, 0.75, -0.12),
  stretch(star(9, 0.72), 1, 0.78),
  star(5, 0.45, 0.2),
  stretch(star(7, 0.8, 0.16), 1, 0.74),
  triangular(star(9, 0.8)),
  stretch(petals(8, 0.72, 0.4), 1, 0.74),
  pear(petals(8, 0.8, 0.34)),
  star(9, 0.62),
  square(star(8, 0.66)),
  stretch(star(12, 0.8), 1, 0.72),
  star(6, 0.52, 0.2),
  stretch(petals(10, 0.8, 0.4), 0.72),
  stretch(star(10, 0.72), 0.76),
  pear(star(8, 0.58, 0.1)),
  petals(7, 0.62, 0.48),
  triangular(star(10, 0.62)),
  triangular(petals(9, 0.78, 0.4)),
  petals(10, 0.8, 0.46),
  twoStars(4, 0.8, 0.62),
  pear(star(11, 0.76)),
  triangular(star(12, 0.76, 0.1)),
  twoStars(5, 0.82, 0.66),
  stretch(petals(8, 0.66, 0.5), 0.8),
  square(star(12, 0.8)),
  stretch(star(7, 0.62, 0.16), 0.78),
  star(9, 0.52, 0.12),
  twoStars(4, 0.7, 0.55, 0.12),
  star(11, 0.64),

  // Rosettes
  twoStars(6, 0.84, 0.7),
  star(12, 0.78),
  blossom(5, 0.6, 0.12, 0.3),
  star(10, 0.6, 0.12),
  petals(9, 0.66, 0.5),
  twoStars(5, 0.7, 0.55, 0.1),
  star(12, 0.68),
  blossom(6, 0.66, 0.12, 0.3),
  star(11, 0.72, 0.24),
  twoStars(7, 0.84, 0.7),
  stretch(star(12, 0.76, 0.24), 0.8),
  twoStars(6, 0.72, 0.58),
  blossom(4, 0.6, 0.14, 0.24),
  petals(11, 0.72, 0.5),
  star(13, 0.74),
  square(petals(12, 0.76, 0.4)),
  blossom(7, 0.7, 0.12, 0.34),
  triangular(star(12, 0.66, 0.1)),
  twoStars(7, 0.72, 0.6),
  star(14, 0.78),
  blossom(5, 0.48, 0.18, 0.34),
  stretch(petals(12, 0.72, 0.55), 1, 0.78),
  twoStars(5, 0.8, 0.5, 0.18),
  star(13, 0.62, 0.12),
  blossom(8, 0.6, 0.14, 0.36),
  square(star(16, 0.78)),
  star(14, 0.68),
  twoStars(7, 0.78, 0.58, 0.16),

  // The crown jewels
  blossom(6, 0.52, 0.2, 0.36),
  star(16, 0.8),
  twoStars(8, 0.74, 0.6),
  blossom(9, 0.7, 0.16, 0.36),
  star(15, 0.64, 0.12),
  twoStars(9, 0.8, 0.64),
  blossom(7, 0.52, 0.2, 0.38),
  star(16, 0.66, 0.14),
  twoStars(8, 0.8, 0.54, 0.18),
  blossom(10, 0.66, 0.2, 0.4),
];

export interface Facet {
  points: Point[];
  light: number; // -1 dark to 1 bright, lit from the top left
  accent: boolean; // in the second colour of the gem
}

export interface Cut {
  outline: Point[];
  tips: Point[]; // the outermost corners
  facets: Facet[]; // from the centre outward, the order they gain colour
}

const STEPS = 6; // straight pieces per half of a curved edge

/** The edge from a to b: its first half, and its second half. */
function edge([ax, ay, bulge = 0]: Corner, [bx, by]: Corner): [Point[], Point[]] {
  const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
  // Clockwise, so outward is to the left of the way from a to b.
  const [ox, oy] = [(by - ay) * bulge, (ax - bx) * bulge];
  const steps = bulge ? STEPS : 1;
  const points = times(2 * steps + 1, (i): Point => {
    const t = i / (2 * steps);
    const out = 4 * t * (1 - t); // a parabola through the ends
    const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
    return i === steps ? [mx + ox, my + oy] : [x + ox * out, y + oy * out];
  });
  return [points.slice(0, steps + 1), points.slice(steps)];
}

const middle = (points: Point[]): Point => [
  points.reduce((sum, p) => sum + p[0], 0) / points.length,
  points.reduce((sum, p) => sum + p[1], 0) / points.length,
];

/** One ring of facets, or two for the finer gems. */
function cut(corners: Corner[], rings: 1 | 2): Cut {
  const n = corners.length;
  const edges = corners.map((c, i) => edge(c, corners[(i + 1) % n]));
  const drawn = edges.flatMap(([a, b]) => [...a.slice(0, -1), ...b.slice(0, -1)]);
  // Petals bulge beyond their corners: bring every gem to the same reach.
  const reach = Math.max(...drawn.map(([x, y]) => Math.hypot(x, y)));
  const fit = ([x, y]: Point): Point => [x / reach, y / reach];
  const outer = corners.map(([x, y]) => fit([x, y]));
  const mids = edges.map(([a]) => fit(a.at(-1)!));

  const scaled = (points: Point[], by: number) => points.map(([x, y]): Point => [x * by, y * by]);
  const next = (points: Point[], i: number) => points[(i + 1) % n];
  const facets: [Point[], boolean][] = [];
  const inner = scaled(outer, rings === 2 ? 0.64 : 0.55);
  if (rings === 1) {
    inner.forEach((p, i) => facets.push([[[0, 0], p, next(inner, i)], false]));
  } else {
    // A rosette at the heart, turned so its points face the notches.
    const heart = scaled(mids, 0.36);
    heart.forEach((p, i) => facets.push([[[0, 0], p, next(heart, i)], true]));
    inner.forEach((p, i) => facets.push([[heart[(i + n - 1) % n], p, heart[i]], false]));
    inner.forEach((p, i) => facets.push([[heart[i], p, next(inner, i)], false]));
  }
  edges.forEach(([a, b], i) => {
    const [p, q] = [inner[i], next(inner, i)];
    const mid = mids[i];
    facets.push([[p, ...a.map(fit)], false], [[p, mid, q], rings === 2], [[q, ...b.map(fit)], false]);
  });
  const far = Math.max(...outer.map(([x, y]) => Math.hypot(x, y)));
  const tips = far > 0.99 ? outer : mids;
  return {
    outline: drawn.map(fit),
    tips: tips.filter(([x, y]) => Math.hypot(x, y) > 0.99),
    facets: facets.map(([points, accent], i) => {
      const [x, y] = middle(points);
      const light = -(x * 0.5 + y * 0.8) + (i % 2 ? 0.12 : -0.12);
      // In few steps, so that many facets share a colour and are drawn as one.
      return { points, accent, light: Math.round(light * 6) / 6 };
    }),
  };
}

/** From this place on, gems have a second ring of facets. */
export const FINE = 76;
export const CUTS = CORNERS.map((corners, place) => cut(corners, place < FINE ? 1 : 2));
