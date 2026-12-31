import { memo } from "react";
import { cutOf, gemScale, grandeur, JEWELS, paintGem } from "./gems";
import { css, type Point } from "./mosaic";
import { SURAHS } from "./surahs";

const path = (points: Point[]) =>
  `M${points.map(([x, y]) => `${(x * 50).toFixed(1)} ${(y * 50).toFixed(1)}`).join("L")}Z`;

const SPARKLE = "M0-13Q1.5-1.5 13 0 1.5 1.5 0 13-1.5 1.5-13 0-1.5-1.5 0-13Z";

interface Props {
  surah: number;
  memorized: number;
  due: number;
  fullSize?: boolean;
}

/** Decorative: whatever contains it gives the name and the numbers. */
export default memo(function Gem({ surah, memorized, due, fullSize }: Props) {
  const complete = memorized >= SURAHS[surah - 1].ayat;
  const cut = cutOf(surah);
  const outline = path(cut.outline);
  const grand = grandeur(surah);
  // One path per colour: with 114 gems, one per facet is slow on phones.
  const shades = new Map<string, string>();
  for (const { points, color } of paintGem(surah, memorized, due)) {
    const key = css(color);
    shades.set(key, (shades.get(key) ?? "") + path(points));
  }
  return (
    <svg className={`gem grand-${grand}${complete ? " complete" : ""}`} viewBox="-62 -62 124 124" aria-hidden="true">
      <g transform={`scale(${fullSize ? 1 : gemScale(surah).toFixed(3)})`}>
        {complete && <path d={outline} className="setting" />}
        {[...shades].map(([color, d]) => (
          // The thin stroke closes hairline gaps between facets.
          <path key={color} d={d} fill={color} stroke={color} strokeWidth="0.6" />
        ))}
        {/* Gold beads on the points of the finest gems. */}
        {grand === 3 &&
          cut.tips.map(([x, y], i) => (
            <circle key={i} cx={x * 57} cy={y * 57} r="3.5" className="bead" />
          ))}
        {complete && !due && <path d={SPARKLE} transform="translate(24 -30)" className="sparkle" />}
      </g>
    </svg>
  );
});

/** A small round jewel that stands for a person. */
export function Avatar({ name, color }: { name: string; color: number }) {
  return (
    <span className="avatar" style={{ background: css(JEWELS[color].color) }} aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
