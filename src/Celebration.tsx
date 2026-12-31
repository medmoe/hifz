import Dialog from "./Dialog";
import Gem from "./Gem";
import { SURAHS } from "./surahs";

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
  const { name, ayat } = SURAHS[surah - 1];
  return (
    <Dialog title="Masha'Allah!" className="celebration" onClose={onClose}>
      <div className="prize">
        <Gem surah={surah} memorized={ayat} due={0} fullSize />
        <Sparkles />
      </div>
      {again ? (
        <p>
          You recited all of <strong>{name}</strong> from memory!
        </p>
      ) : (
        <p>
          You memorized all of <strong>{name}</strong>. Its gem is yours!
        </p>
      )}
      {leaving && <p>Your treasure opens in a moment.</p>}
      <button className="big" onClick={onHome}>
        See my treasure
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
