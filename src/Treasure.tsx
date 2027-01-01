import { useMemo, useState } from "react";
import Account from "./AccountDialog";
import { readPasted, type Carried } from "./carry";
import Gem, { Avatar } from "./Gem";
import { JUZ } from "./gems";
import Icon from "./Icon";
import Install from "./Install";
import { isInstalled, isIPhone } from "./homeScreen";
import type { Profile } from "./profiles";
import type { Progress } from "./progress";
import { lastAyah, type Settings } from "./session";
import LanguagePicker from "./LanguagePicker";
import { useStore } from "./store";
import { SURAHS } from "./surahs";
import { useText } from "./text";
import { applyUpdate, update } from "./updates";

interface Props {
  profile: Profile;
  settings: Settings;
  progress: Progress;
  due: Map<number, number[]>;
  onOpen: (surah: number) => void;
  onReview: (surah: number) => void;
  onContinue: () => void;
  onProfiles: () => void;
  onLanguage: () => void;
  onBring: (carried: Carried) => void;
}

export default function Treasure(props: Props) {
  const t = useText();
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
  const last = lastAyah(settings);
  const updateReady = useStore(update) !== null;

  return (
    <main className="treasure">
      <header className="top">
        <h1>{t.myTreasure}</h1>
        <LanguagePicker onChange={props.onLanguage} />
        <button className="who" onClick={props.onProfiles}>
          <Avatar name={profile.name} color={profile.color} />
          <span>
            <span className="visually-hidden">{t.changePerson} </span>
            <bdi>{profile.name}</bdi>
          </span>
        </button>
      </header>

      {updateReady && (
        <p className="card notice" role="status">
          {t.updateReady}
          <button onClick={applyUpdate}>{t.updateNow}</button>
        </p>
      )}
      {!ayat && isIPhone() && isInstalled() && <Paste onBring={props.onBring} />}
      {!ayat && <Account fresh />}

      <button className="continue" onClick={props.onContinue}>
        <Gem surah={settings.surah} memorized={memorized.get(settings.surah) ?? 0} due={0} fullSize />
        <span>
          <strong>{ayat ? t.continue : t.start}</strong>
          {t.session(t.surah(settings.surah), settings.first, last)}
        </span>
        <Icon name="right" />
      </button>

      <p className="totals">
        <span>{t.totalAyat(ayat)}</span>
        <span>{t.totalGems(gems)}</span>
      </p>

      {due.size > 0 && (
        <section className="card" aria-label={t.gemsToPolish}>
          <h2>
            {t.polishGems}
            <small>{t.polishGemsHint}</small>
          </h2>
          <ul className="gems">
            {[...due].map(([surah, list]) => (
              <li key={surah}>
                <button onClick={() => props.onReview(surah)}>
                  <Gem surah={surah} memorized={memorized.get(surah) ?? 0} due={list.length} />
                  <strong>{t.surah(surah)}</strong>
                  <small>{t.toPolish(list.length)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="juz-list">
        {JUZ.map(({ first, last, surahs }) => (
          <section key={first} className={surahs.length > 4 ? "wide" : undefined}>
            <h2>
              {t.juz(first, last)}
              <small>{t.gems(surahs.filter(isComplete).length, surahs.length)}</small>
            </h2>
            <ul className="gems">
              {surahs.map((surah) => {
                const count = memorized.get(surah) ?? 0;
                const { ayat } = SURAHS[surah - 1];
                return (
                  <li key={surah}>
                    <button onClick={() => props.onOpen(surah)}>
                      <Gem surah={surah} memorized={count} due={due.get(surah)?.length ?? 0} />
                      <strong>{t.surah(surah)}</strong>
                      <small>{count >= ayat ? t.complete : t.of(count, ayat)}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {ayat > 0 && <Account fresh={false} />}
      <Install />

      <footer>{t.credits(`${import.meta.env.BASE_URL}quran-uthmani.txt`)}</footer>
    </main>
  );
}

/** For the first start from the Home Screen of an iPhone. */
function Paste({ onBring }: { onBring: (carried: Carried) => void }) {
  const t = useText();
  const [failed, setFailed] = useState(false);
  async function paste() {
    const carried = readPasted(await navigator.clipboard.readText().catch(() => ""));
    if (carried) onBring(carried);
    else setFailed(true);
  }
  return (
    <div className="card notice">
      <span>
        {t.usedBefore}
        {failed && (
          <small role="alert">{t.nothingToPaste}</small>
        )}
      </span>
      <button onClick={() => void paste()}>{t.paste}</button>
    </div>
  );
}
