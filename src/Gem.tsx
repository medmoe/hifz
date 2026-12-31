import { memo } from "react";
import { gemOutline, gemScale, JEWELS, paintGem } from "./gems";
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
  const outline = path(gemOutline(surah));
  return (
    <svg className={complete ? "gem complete" : "gem"} viewBox="-62 -62 124 124" aria-hidden="true">
      <g transform={`scale(${fullSize ? 1 : gemScale(surah).toFixed(3)})`}>
        {complete && <path d={outline} className="setting" />}
        {paintGem(surah, memorized, due).map((facet, i) => {
          const color = css(facet.color);
          // The thin stroke closes hairline gaps between facets.
          return <path key={i} d={path(facet.points)} fill={color} stroke={color} strokeWidth="0.6" />;
        })}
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
