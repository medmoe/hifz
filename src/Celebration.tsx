import Dialog from "./Dialog";
import Gem from "./Gem";
import { SURAHS } from "./surahs";
import { useText } from "./text";

interface Props {
  surah: number;
  onHome: () => void;
  onClose: () => void;
  /** The surah was already complete, and has now been recited again. */
  again?: boolean;
  /** The dashboard opens by itself. */
  leaving?: boolean;
}

export default function Celebration({ surah, onHome, onClose, again, leaving }: Props) {
  const t = useText();
  const { ayat } = SURAHS[surah - 1];
  return (
    <Dialog title={t.congratulations} className="celebration" onClose={onClose}>
      <div className="prize">
        <Gem surah={surah} memorized={ayat} due={0} fullSize />
        <Sparkles />
      </div>
      <p>{again ? t.recitedAll(t.surah(surah)) : t.memorizedAll(t.surah(surah))}</p>
      {leaving && <p>{t.opensSoon}</p>}
      <button className="big" onClick={onHome}>
        {t.seeTreasure}
      </button>
    </Dialog>
  );
}

export function Sparkles() {
  return (
    <div className="sparkles" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--angle": `${(i * 360) / 14}deg`,
              "--reach": `${i % 2 ? 9 : 6.5}rem`,
              "--delay": `${(i % 3) * 70}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
