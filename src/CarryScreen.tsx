import type { Carried } from "./carry";
import { Avatar } from "./Gem";
import LanguagePicker from "./LanguagePicker";
import { useText } from "./text";

interface Props {
  carried: Carried;
  failed: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

/** Someone followed a link that brings progress along. Links can come from
 * anywhere, so it asks first. */
export default function CarryScreen({ carried, failed, onAccept, onDecline }: Props) {
  const t = useText();
  return (
    <main className="people">
      <header className="top">
        <h1>{t.bringTitle}</h1>
        <LanguagePicker />
      </header>
      <ul>
        {carried.people.map(({ profile, progress }) => {
          const count = Object.values(progress).filter((r) => r.memorized).length;
          return (
            <li key={profile.id} className="person">
              <Avatar name={profile.name} color={profile.color} />
              <span>
                <bdi>{profile.name}</bdi>
                <small>{t.memorized(count)}</small>
              </span>
            </li>
          );
        })}
      </ul>
      <p>{t.bringHint}</p>
      {failed && (
        <p role="alert" className="alert">
          {t.bringFailed}
        </p>
      )}
      <div className="confirm">
        <button className="big" onClick={onAccept}>
          {t.bring}
        </button>
        <button onClick={onDecline}>{t.noThanks}</button>
      </div>
    </main>
  );
}
