import { useEffect, useState } from "react";
import Dialog from "./Dialog";
import { estimateBytes, library, savedAyat } from "./library";
import { lastAyah, VOICE_NAMES, VOICES, voicesOf, type Settings } from "./session";
import { useStore } from "./store";
import { SURAHS } from "./surahs";
import { loadTimings, type Timings } from "./timings";

const range = (first: number, last: number) =>
  first === last ? `ayah ${first}` : `ayat ${first} to ${last}`;

/** For the button that opens the dialog. Null where nothing can be saved. */
export function useOfflineStatus(settings: Settings): string | null {
  const { available, saved, saving } = useStore(library.store);
  if (!available) return null;
  if (saving?.surah === settings.surah) return `Saving, ${percent(saving)}%`;
  const count = savedAyat(saved, settings.surah, settings.first, lastAyah(settings), voicesOf(settings));
  if (count === settings.count) return "On this device";
  return count ? `${count} of ${settings.count} ayat on this device` : "Save these ayat on this device";
}

const percent = ({ done, total }: { done: number; total: number }) =>
  Math.floor((done / total) * 100);

export default function OfflineDialog({ settings, onClose }: { settings: Settings; onClose: () => void }) {
  const { surah, first, count, reciter } = settings;
  const voices = voicesOf(settings);
  const last = lastAyah(settings);
  const { name, ayat } = SURAHS[surah - 1];
  const { saved, saving, error } = useStore(library.store);
  const here = savedAyat(saved, surah, first, last, voices);
  const [timings, setTimings] = useState<Timings | null>(null);

  useEffect(() => {
    let wanted = true;
    void loadTimings(surah).then((t) => wanted && setTimings(t));
    return () => void (wanted = false);
  }, [surah]);

  // What is already here does not have to be downloaded again.
  const bytes = voices.reduce((sum, voice) => {
    const missing = count - savedAyat(saved, surah, first, last, [voice]);
    return sum + (timings ? (estimateBytes(timings, first, last, [voice]) * missing) / count : 0);
  }, 0);
  const megabytes = Math.ceil(bytes / 1e6);

  return (
    <Dialog title="Listen offline" onClose={onClose}>
      <div className="offline">
        <p>
          {name}, {range(first, last)}:{" "}
          {here === count
            ? reciter === "both"
              ? "both voices play without a connection."
              : `${VOICE_NAMES[reciter]} plays without a connection.`
            : here
              ? `${here} of ${count} ayat are on this device.`
              : "not on this device yet."}
        </p>
        {saving ? (
          <>
            <label>
              Saving {SURAHS[saving.surah - 1].name}, {percent(saving)}%
              <progress value={saving.done} max={saving.total} />
            </label>
            <p className="hint">Keep the app open until it is done. You can listen meanwhile.</p>
            <button onClick={() => library.stop()}>Stop</button>
          </>
        ) : (
          here < count && (
            <button className="big" onClick={() => void library.save(surah, first, last, voices)}>
              Save for offline
              {megabytes > 0 && <small>about {megabytes} MB</small>}
            </button>
          )
        )}
        {error && <p role="alert">{error}</p>}
        {!saving && VOICES.some((voice) => savedAyat(saved, surah, 1, ayat, [voice]) > 0) && (
          <button className="quiet" onClick={() => void library.remove(surah)}>
            Remove from this device
          </button>
        )}
        <p className="hint">
          Ayat you listen to are kept as well. Removing takes away the recitations of this surah,
          never your progress.
        </p>
      </div>
    </Dialog>
  );
}
