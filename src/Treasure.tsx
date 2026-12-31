import { useMemo } from "react";
import Gem, { Avatar } from "./Gem";
import { JUZ } from "./gems";
import Icon from "./Icon";
import type { Profile } from "./profiles";
import type { Progress } from "./progress";
import { lastAyah, type Settings } from "./session";
import { SURAHS } from "./surahs";

interface Props {
  profile: Profile;
  settings: Settings;
  progress: Progress;
  due: Map<number, number[]>;
  onOpen: (surah: number) => void;
  onReview: (surah: number) => void;
  onContinue: () => void;
  onProfiles: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function Treasure(props: Props) {
  const { profile, settings, progress, due } = props;
  const memorized = useMemo(() => {
    const counts = new Map<number, number>();
    for (const [key, record] of Object.entries(progress)) {
      const surah = Number(key.split(":")[0]);
      if (record.memorized) counts.set(surah, (counts.get(surah) ?? 0) + 1);
    }
    return counts;
  }, [progress]);
  const ayat = [...memorized.values()].reduce((sum, n) => sum + n, 0);
  const isComplete = (surah: number) => (memorized.get(surah) ?? 0) >= SURAHS[surah - 1].ayat;
  const gems = SURAHS.filter((_, i) => isComplete(i + 1)).length;
  const { name } = SURAHS[settings.surah - 1];
  const last = lastAyah(settings);

  return (
    <main className="treasure">
      <header className="top">
        <h1>My treasure</h1>
        <button className="who" onClick={props.onProfiles}>
          <Avatar name={profile.name} color={profile.color} />
          <span>
            <span className="visually-hidden">Change person: </span>
            {profile.name}
          </span>
        </button>
      </header>

      <button className="continue" onClick={props.onContinue}>
        <Gem surah={settings.surah} memorized={memorized.get(settings.surah) ?? 0} due={0} fullSize />
        <span>
          <strong>{ayat ? "Continue" : "Start"}</strong>
          {name}, {settings.first === last ? `ayah ${last}` : `ayat ${settings.first} to ${last}`}
        </span>
        <Icon name="right" />
      </button>

      <p className="totals">
        <span>
          <strong>{ayat}</strong> {ayat === 1 ? "ayah" : "ayat"} memorized
        </span>
        <span>
          <strong>{gems}</strong> of 114 gems complete
        </span>
      </p>

      {due.size > 0 && (
        <section className="card" aria-label="Gems to polish">
          <h2>
            Polish your gems
            <small>These have gathered some dust. Recite them to make them shine.</small>
          </h2>
          <ul className="gems">
            {[...due].map(([surah, list]) => (
              <li key={surah}>
                <button onClick={() => props.onReview(surah)}>
                  <Gem surah={surah} memorized={memorized.get(surah) ?? 0} due={list.length} />
                  <strong>{SURAHS[surah - 1].name}</strong>
                  <small>{plural(list.length, "ayah", "ayat")} to polish</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="juz-list">
        {JUZ.map(({ title, surahs }) => (
          <section key={title} className={surahs.length > 4 ? "wide" : undefined}>
            <h2>
              {title}
              <small>
                {surahs.filter(isComplete).length} of {plural(surahs.length, "gem", "gems")}
              </small>
            </h2>
            <ul className="gems">
              {surahs.map((surah) => {
                const count = memorized.get(surah) ?? 0;
                const { name, ayat } = SURAHS[surah - 1];
                return (
                  <li key={surah}>
                    <button onClick={() => props.onOpen(surah)}>
                      <Gem surah={surah} memorized={count} due={due.get(surah)?.length ?? 0} />
                      <strong>{name}</strong>
                      <small>{count >= ayat ? "Complete" : `${count} of ${ayat}`}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <footer>
        Quran text: <a href="https://tanzil.net">Tanzil Project</a> (Uthmani 1.1,{" "}
        <a href={`${import.meta.env.BASE_URL}quran-uthmani.txt`}>text and copyright notice</a>).
        Recitations: <a href="https://everyayah.com">EveryAyah</a>. Word timings converted from{" "}
        <a href="https://github.com/cpfair/quran-align">quran-align</a> by Colin Fair (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
      </footer>
    </main>
  );
}
