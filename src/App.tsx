import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Mosaic from "./Mosaic";
import NumberField from "./NumberField";
import { Player, type PlayerState } from "./player";
import {
  ayahKey,
  daysUntilDue,
  dueBySurah,
  isDue,
  loadProgress,
  saveProgress,
  withMemorized,
  withReviewed,
  type Progress,
} from "./progress";
import { loadText, splitBasmala, type QuranText } from "./quran";
import { lastAyah, MAX_REPEATS, tidy, type Settings } from "./session";
import { SURAHS } from "./surahs";

const SETTINGS_KEY = "hifz.settings";

function loadSettings(): Settings {
  try {
    return tidy(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{"count":4}'));
  } catch {
    return tidy({});
  }
}

const player = new Player(loadSettings());

function statusLine({ status, segment, passes, error }: PlayerState): [string, string] {
  if (status === "error") return ["Playback stopped", error];
  if (status === "finished") return ["Session complete", "Press play to go again"];
  if (status === "idle") return ["Ready", "Press play to begin"];
  if (!segment || status === "loading") return ["Loading the recitation…", ""];
  const { step, kind, gain } = segment;
  const voice = {
    abdul_basit: "Abdul Basit",
    husary: gain ? "Al-Husary" : "Al-Husary, silent: recite alone",
    turn: "Your turn: recite alone",
  }[kind];
  return [`Ayah ${step.ayah} · ${voice}`, `Pass ${step.pass} of ${passes}`];
}

/** The time, refreshed when the app is reopened, so tiles fade on the right day. */
function useNow(): [number, () => void] {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => void (!document.hidden && setNow(Date.now()));
    const timer = setInterval(refresh, 60 * 60 * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return [now, () => setNow(Date.now())];
}

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [progress, setProgress] = useState(loadProgress);
  const [saved, setSaved] = useState(true);
  const [selected, setSelected] = useState<number | null>(null); // null follows the recitation
  const [text, setText] = useState<QuranText | null>(null);
  const [textError, setTextError] = useState("");
  const playback = useSyncExternalStore(player.subscribe, player.getState);
  const [now, refreshNow] = useNow();

  const { surah, first } = settings;
  const { name, arabic, ayat } = SURAHS[surah - 1];
  const last = lastAyah(settings);
  const active = playback.status === "playing" || playback.status === "paused";
  const playing = active ? (playback.segment?.step.ayah ?? null) : null;
  const shown = selected ?? playing ?? first;
  const record = progress[ayahKey(surah, shown)];
  const due = useMemo(() => dueBySurah(progress, now), [progress, now]);
  const memorized = useMemo(() => countMemorized(progress, surah), [progress, surah]);

  const fetchText = useCallback(() => {
    setTextError("");
    loadText().then(setText, (e: Error) => setTextError(e.message));
  }, []);
  useEffect(fetchText, [fetchText]);

  // Another tab may have changed the progress.
  useEffect(() => {
    const onStorage = () => setProgress(loadProgress());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function change(part: Partial<Settings>) {
    const next = tidy({ ...settings, ...part });
    setSettings(next);
    player.update(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Only the convenience of remembering the selection is lost.
    }
  }

  function changeRange(part: Partial<Settings>) {
    setSelected(null);
    change(part);
  }

  function storeProgress(next: Progress) {
    setProgress(next);
    refreshNow();
    setSaved(saveProgress(next));
  }

  const select = useCallback((ayah: number) => setSelected(ayah), []);

  const [basmala, ayahText] = splitBasmala(surah, shown, text?.get(`${surah}:${shown}`) ?? "");
  const [headline, detail] = statusLine(playback);
  const surahDue = due.get(surah) ?? [];

  return (
    <>
      <main>
        <section className="dome">
          <h1>
            <label>
              <span className="visually-hidden">Surah</span>
              <select
                value={surah}
                onChange={(e) => changeRange({ surah: Number(e.target.value), first: 1, count: 5 })}
              >
                {SURAHS.map((s, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}. {s.name}
                  </option>
                ))}
              </select>
            </label>
            <span lang="ar" dir="rtl" className="surah-arabic">
              {arabic}
            </span>
          </h1>
          <Mosaic
            surah={surah}
            name={name}
            count={ayat}
            progress={progress}
            now={now}
            first={first}
            last={last}
            selected={shown}
            playing={playing}
            onSelect={select}
          />
          <p className="tally">
            {memorized === ayat
              ? `Alhamdulillah! All ${ayat} ayat memorized`
              : `${memorized} of ${ayat} ayat memorized`}
          </p>
        </section>

        <div className="panels">
          {!saved && (
            <p role="alert" className="alert">
              Your progress could not be saved in this browser. It will be lost when you close the
              page. Private browsing or full storage can cause this.
            </p>
          )}

          <section className="ayah" aria-label="Ayah">
            <header>
              <button
                aria-label="Show previous ayah"
                disabled={shown <= 1}
                onClick={() => setSelected(shown - 1)}
              >
                ‹
              </button>
              <h2>
                Ayah {shown}
                <small>{describeRecord(record, now)}</small>
              </h2>
              <button
                aria-label="Show next ayah"
                disabled={shown >= ayat}
                onClick={() => setSelected(shown + 1)}
              >
                ›
              </button>
            </header>
            <div lang="ar" dir="rtl" className="quran">
              {basmala && <p className="basmala">{basmala}</p>}
              <p>{ayahText}</p>
            </div>
            {textError && (
              <p role="alert" className="alert">
                The Arabic text did not load. <button onClick={fetchText}>Try again</button>
              </p>
            )}
            <div className="actions">
              {isDue(record, now) && (
                <button
                  className="primary"
                  onClick={() =>
                    storeProgress(withReviewed(progress, ayahKey(surah, shown), Date.now()))
                  }
                >
                  Reviewed
                </button>
              )}
              <button
                className={record?.memorized ? "" : "primary"}
                onClick={() =>
                  storeProgress(
                    withMemorized(progress, ayahKey(surah, shown), !record?.memorized, Date.now()),
                  )
                }
              >
                {record?.memorized ? "Undo memorized" : "Mark memorized"}
              </button>
              {shown !== first && (
                <button onClick={() => changeRange({ first: shown })}>Start from here</button>
              )}
              {selected !== null && playing !== null && selected !== playing && (
                <button onClick={() => setSelected(null)}>Back to ayah {playing}</button>
              )}
            </div>
          </section>

          {due.size > 0 && (
            <section aria-label="Review">
              <h2>To review</h2>
              <div className="chips">
                {surahDue.map((ayah) => (
                  <button key={ayah} onClick={() => setSelected(ayah)}>
                    Ayah {ayah}
                  </button>
                ))}
                {[...due]
                  .filter(([s]) => s !== surah)
                  .map(([s, list]) => (
                    <button
                      key={s}
                      onClick={() => {
                        changeRange({ surah: s, first: list[0], count: 1 });
                      }}
                    >
                      {SURAHS[s - 1].name}: {list.length}
                    </button>
                  ))}
              </div>
            </section>
          )}

          <section aria-label="Session">
            <h2>
              Session
              <small>
                {first === last ? `Ayah ${first}` : `Ayat ${first} to ${last}`}
              </small>
            </h2>
            <NumberField
              label="First ayah"
              value={first}
              max={ayat}
              onChange={(v) => changeRange({ first: v })}
            />
            <NumberField
              label="Number of ayat"
              value={settings.count}
              max={ayat - first + 1}
              onChange={(v) => changeRange({ count: v })}
            />
            <NumberField
              label="Repeat the range"
              value={settings.repeats}
              max={MAX_REPEATS}
              onChange={(v) => change({ repeats: v })}
            />
            <NumberField
              label="Repeat each ayah"
              value={settings.each}
              max={MAX_REPEATS}
              onChange={(v) => change({ each: v })}
            />
            <label className="field">
              <span>
                Cumulative
                <small>1, then 1-2, then 1-2-3</small>
              </span>
              <input
                type="checkbox"
                checked={settings.cumulative}
                onChange={(e) => changeRange({ cumulative: e.target.checked })}
              />
            </label>
            <label className="field">
              <span>
                My turn
                <small>Silence after each ayah to recite alone</small>
              </span>
              <input
                type="checkbox"
                checked={settings.silentTurn}
                onChange={(e) => change({ silentTurn: e.target.checked })}
              />
            </label>
            {active && (
              <p className="hint">
                A new range starts over. Other changes begin with the next pass.
              </p>
            )}
          </section>

          <footer>
            Quran text: <a href="https://tanzil.net">Tanzil Project</a> (Uthmani 1.1,{" "}
            <a href={`${import.meta.env.BASE_URL}quran-uthmani.txt`}>text and copyright notice</a>
            ). Recitations: <a href="https://everyayah.com">EveryAyah</a>.
          </footer>
        </div>
      </main>

      <div className="player">
        <div className="status" aria-live="off">
          <strong>{headline}</strong>
          <span>{detail}</span>
        </div>
        <button aria-label="Previous ayah" disabled={!active} onClick={() => player.jump(-1)}>
          <Icon d="M7 5v14M19 5v14L9 12z" />
        </button>
        <button
          className="play"
          aria-label={
            { playing: "Pause", loading: "Stop loading" }[playback.status as string] ?? "Play"
          }
          onClick={() => {
            // Starting shows the ayah being recited; pausing keeps the view.
            if (playback.status !== "playing") setSelected(null);
            player.toggle();
          }}
        >
          <Icon
            d={
              playback.status === "playing"
                ? "M8 5v14M16 5v14"
                : playback.status === "loading"
                  ? "M7 7h10v10H7z"
                  : "M8 5v14l11-7z"
            }
          />
        </button>
        <button aria-label="Next ayah" disabled={!active} onClick={() => player.jump(1)}>
          <Icon d="M17 5v14M5 5v14l10-7z" />
        </button>
      </div>
    </>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const countMemorized = (progress: Progress, surah: number) =>
  Object.entries(progress).filter(([key, r]) => r.memorized && key.startsWith(`${surah}:`)).length;

function describeRecord(record: Progress[string] | undefined, now: number): string {
  if (!record?.memorized) return "Not memorized yet";
  if (isDue(record, now)) return "Memorized, time to review";
  const days = daysUntilDue(record, now);
  return `Memorized, review in ${days} ${days === 1 ? "day" : "days"}`;
}
