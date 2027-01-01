import { useCallback, useEffect, useState } from "react";
import AyahText from "./AyahText";
import Celebration, { Sparkles } from "./Celebration";
import Icon from "./Icon";
import Mosaic from "./Mosaic";
import OfflineDialog, { useOfflineStatus } from "./OfflineDialog";
import type { Player, PlayerState } from "./player";
import {
  ayahKey,
  countMemorized,
  daysUntilDue,
  isDue,
  withMemorized,
  withReviewed,
  type Progress,
} from "./progress";
import { loadText, type QuranText } from "./quran";
import SessionDialog from "./SessionDialog";
import { lastAyah, wholeSurah, type Settings } from "./session";
import { SURAHS } from "./surahs";
import { useText, type Text } from "./text";

interface Props {
  settings: Settings;
  progress: Progress;
  now: number;
  due: number[]; // ayat of this surah to review
  player: Player;
  playback: PlayerState;
  selected: number | null; // null follows the recitation
  onSelect: (ayah: number | null) => void;
  onSettings: (part: Partial<Settings>) => void;
  onProgress: (next: Progress) => void;
  onSolo: () => void;
  onHome: () => void;
}

export default function SurahScreen(props: Props) {
  const { settings, progress, now, due, player, playback, selected, onSelect, onSettings } = props;
  const t = useText();
  const [text, setText] = useState<QuranText | null>(null);
  const [textError, setTextError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [offline, setOffline] = useState(false);
  const offlineStatus = useOfflineStatus(settings);
  const [sparkles, setSparkles] = useState(0); // counts up, to restart the animation
  const [completed, setCompleted] = useState(false);

  const { surah, first } = settings;
  const { arabic, ayat } = SURAHS[surah - 1];
  const last = lastAyah(settings);
  const active = playback.status === "playing" || playback.status === "paused";
  const playing = active ? (playback.segment?.step.ayah ?? null) : null;
  const shown = selected ?? playing ?? first;
  const key = ayahKey(surah, shown);
  const record = progress[key];
  const memorized = countMemorized(progress, surah);

  const fetchText = useCallback(() => {
    setTextError(false);
    loadText().then(setText, () => setTextError(true));
  }, []);
  useEffect(fetchText, [fetchText]);

  function toggleMemorized() {
    const learned = !record?.memorized;
    props.onProgress(withMemorized(progress, key, learned, Date.now()));
    if (!learned) return;
    setSparkles((n) => n + 1);
    if (memorized + 1 === ayat) setCompleted(true);
  }

  return (
    <main className="surah">
      <header className="top">
        <button className="round" aria-label={t.myTreasure} onClick={props.onHome}>
          <Icon name="left" />
        </button>
        <h1>
          <span className="visually-hidden">{t.surahLabel}</span>
          <select
            aria-label={t.surahLabel}
            value={surah}
            onChange={(e) => onSettings(wholeSurah(Number(e.target.value)))}
          >
            {SURAHS.map((_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}. {t.surah(i + 1)}
              </option>
            ))}
          </select>
        </h1>
        {t.surah(surah) !== arabic && (
          <span lang="ar" dir="rtl" className="surah-arabic">
            {arabic}
          </span>
        )}
      </header>

      <section className="dome">
        <div className="stage">
          <Mosaic
            surah={surah}
            count={ayat}
            progress={progress}
            now={now}
            first={first}
            last={last}
            selected={shown}
            playing={playing}
            onSelect={onSelect}
          />
          {sparkles > 0 && <Sparkles key={sparkles} />}
        </div>
        <p className="tally">
          {t.tally(memorized, ayat)}
        </p>
      </section>

      <div className="panels">
        <section className="page" aria-label={t.ayahLabel}>
          <header>
            <button
              className="round"
              aria-label={t.showPrevious}
              disabled={shown <= 1}
              onClick={() => onSelect(shown - 1)}
            >
              <Icon name="left" />
            </button>
            <h2>
              {t.ayah(shown)}
              <small>{describeRecord(t, record, now)}</small>
            </h2>
            <button
              className="round"
              aria-label={t.showNext}
              disabled={shown >= ayat}
              onClick={() => onSelect(shown + 1)}
            >
              <Icon name="right" />
            </button>
          </header>
          <AyahText
            surah={surah}
            ayah={shown}
            text={text?.get(`${surah}:${shown}`) ?? ""}
            player={player}
            following={playing === shown}
          />
          {textError && (
            <p role="alert">
              {t.noText} <button onClick={fetchText}>{t.tryAgain}</button>
            </p>
          )}
        </section>

        <div className="actions">
          {isDue(record, now) && (
            <button
              className="big"
              onClick={() => {
                props.onProgress(withReviewed(progress, key, Date.now()));
                setSparkles((n) => n + 1);
              }}
            >
              {t.stillKnow}
            </button>
          )}
          <button className={record?.memorized ? "" : "big"} onClick={toggleMemorized}>
            {record?.memorized ? t.notAfterAll : t.know}
          </button>
          {shown !== first && (
            <button onClick={() => onSettings({ first: shown })}>{t.startHere}</button>
          )}
          {selected !== null && playing !== null && selected !== playing && (
            <button onClick={() => onSelect(null)}>{t.backTo(playing)}</button>
          )}
        </div>

        <button className="session" onClick={() => setEditing(true)}>
          <Icon name="repeat" />
          <span>
            {t.sessionRange(first, last)}
            <small>{t.sessionSummary(settings)}</small>
          </span>
          <span className="change">{t.change}</span>
        </button>

        {offlineStatus !== null && (
          <button className="session" onClick={() => setOffline(true)}>
            <Icon name="download" />
            <span>
              {t.offline}
              <small>{offlineStatus}</small>
            </span>
            <Icon name="right" />
          </button>
        )}

        <button className="session" onClick={props.onSolo}>
          <Icon name="microphone" />
          <span>
            {t.fromMemory}
            <small>{t.fromMemoryHint}</small>
          </span>
          <Icon name="right" />
        </button>

        {due.length > 0 && (
          <section className="card" aria-label={t.ayatToPolish}>
            <h2>
              {t.timeToPolish}
              <small>{t.timeToPolishHint}</small>
            </h2>
            <div className="chips">
              {due.map((ayah) => (
                <button key={ayah} onClick={() => onSelect(ayah)}>
                  {t.ayah(ayah)}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {editing && (
        <SessionDialog
          settings={settings}
          active={active}
          onChange={onSettings}
          onClose={() => setEditing(false)}
        />
      )}
      {offline && <OfflineDialog settings={settings} onClose={() => setOffline(false)} />}
      {completed && (
        <Celebration surah={surah} onHome={props.onHome} onClose={() => setCompleted(false)} />
      )}
    </main>
  );
}

function describeRecord(t: Text, record: Progress[string] | undefined, now: number): string {
  if (!record?.memorized) return t.notMemorized;
  if (isDue(record, now)) return t.timeToPolishAyah;
  return t.polishIn(daysUntilDue(record, now));
}
