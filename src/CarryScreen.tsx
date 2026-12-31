import type { Carried } from "./carry";
import { Avatar } from "./Gem";

interface Props {
  carried: Carried;
  failed: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

/** Someone followed a link that brings progress along. Links can come from
 * anywhere, so it asks first. */
export default function CarryScreen({ carried, failed, onAccept, onDecline }: Props) {
  return (
    <main className="people">
      <h1>Bring your progress here?</h1>
      <ul>
        {carried.people.map(({ profile, progress }) => {
          const count = Object.values(progress).filter((r) => r.memorized).length;
          return (
            <li key={profile.id} className="person">
              <Avatar name={profile.name} color={profile.color} />
              <span>
                {profile.name}
                <small>
                  {count} {count === 1 ? "ayah" : "ayat"} memorized
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      <p>
        From now on, open the app at this address. Progress that is already here is kept, and for
        each ayah the newest entry counts.
      </p>
      {failed && (
        <p role="alert" className="alert">
          Your progress could not be saved in this browser. Private browsing or full storage can
          cause this. It is still safe at the old address.
        </p>
      )}
      <div className="confirm">
        <button className="big" onClick={onAccept}>
          Bring it here
        </button>
        <button onClick={onDecline}>No, thank you</button>
      </div>
    </main>
  );
}
