import { memo, useMemo } from "react";
import { buildTiles, css, EMPTY, mix, shade, SIZE, star, tileColor, type Point } from "./mosaic";
import { ayahKey, fade, type Progress } from "./progress";
import { useText } from "./text";

const MARGIN = 6;
const VIEW = SIZE + MARGIN;
const path = (points: Point[]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

interface Props {
  surah: number;
  count: number;
  progress: Progress;
  now: number;
  first: number;
  last: number;
  selected: number;
  playing: number | null;
  onSelect: (ayah: number) => void;
}

export default memo(function Mosaic(props: Props) {
  const t = useText();
  const { surah, count, progress, now, first, last, selected, playing, onSelect } = props;
  const { tiles, inner } = useMemo(() => buildTiles(count), [count]);
  const records = tiles.map((_, i) => progress[ayahKey(surah, i + 1)]);
  const memorized = records.filter((r) => r?.memorized).length;

  return (
    // The ayah stepper offers the same selection to keyboards and screen readers.
    <svg
      className="mosaic"
      viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`}
      role="img"
      aria-label={t.mosaic(t.surah(surah), memorized, count)}
    >
      {tiles.map((tile, i) => {
        const [bottom, right, top, left] = tile;
        const record = records[i];
        const base = record?.memorized
          ? mix(tileColor(i, count), EMPTY, fade(record, now))
          : EMPTY;
        return (
          <g key={i} data-ayah={i + 1} onClick={() => onSelect(i + 1)}>
            <path d={path([bottom, top, left])} fill={css(shade(base, 0.12))} />
            <path d={path([bottom, right, top])} fill={css(shade(base, -0.14))} />
            <path d={path(tile)} className={record?.memorized ? "edge done" : "edge"} />
          </g>
        );
      })}
      {tiles.slice(first - 1, last).map((tile, i) => (
        <path key={i} d={path(tile)} className="edge in-range" />
      ))}
      <path d={path(tiles[selected - 1])} className="edge selected" />
      {playing && <path d={path(tiles[playing - 1])} className="edge now-playing" />}
      <path d={path(star(inner))} className={memorized === count ? "star complete" : "star"} />
    </svg>
  );
});
