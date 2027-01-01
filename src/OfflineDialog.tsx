import { useEffect, useState } from "react";
import Dialog from "./Dialog";
import { estimateBytes, library, savedAyat } from "./library";
import { lastAyah, VOICES, voicesOf, type Settings } from "./session";
import { useStore } from "./store";
import { SURAHS } from "./surahs";
import { useText } from "./text";
import { loadTimings, type Timings } from "./timings";

/** For the button that opens the dialog. Null where nothing can be saved. */
export function useOfflineStatus(settings: Settings): string | null {
  const t = useText();
  const { available, saved, saving } = useStore(library.store);
  if (!available) return null;
  if (saving?.surah === settings.surah) return t.saving(percent(saving));
  const count = savedAyat(saved, settings.surah, settings.first, lastAyah(settings), voicesOf(settings));
  if (count === settings.count) return t.onDevice;
  return count ? t.partlyOnDevice(count, settings.count) : t.saveAyat;
}

const percent = ({ done, total }: { done: number; total: number }) =>
  Math.floor((done / total) * 100);

export default function OfflineDialog({ settings, onClose }: { settings: Settings; onClose: () => void }) {
  const t = useText();
  const { surah, first, count, reciter } = settings;
  const voices = voicesOf(settings);
  const last = lastAyah(settings);
  const { ayat } = SURAHS[surah - 1];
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
    <Dialog title={t.offline} onClose={onClose}>
      <div className="offline">
        <p>{t.offlineState(t.session(t.surah(surah), first, last), here, count, reciter)}</p>
        {saving ? (
          <>
            <label>
              {t.savingSurah(t.surah(saving.surah), percent(saving))}
              <progress value={saving.done} max={saving.total} />
            </label>
            <p className="hint">{t.keepOpen}</p>
            <button onClick={() => library.stop()}>{t.stop}</button>
          </>
        ) : (
          here < count && (
            <button className="big" onClick={() => void library.save(surah, first, last, voices)}>
              {t.saveOffline}
              {megabytes > 0 && <small>{t.megabytes(megabytes)}</small>}
            </button>
          )
        )}
        {error && <p role="alert">{error}</p>}
        {!saving && VOICES.some((voice) => savedAyat(saved, surah, 1, ayat, [voice]) > 0) && (
          <button className="quiet" onClick={() => void library.remove(surah)}>
            {t.remove}
          </button>
        )}
        <p className="hint">
          {t.offlineHint}
        </p>
      </div>
    </Dialog>
  );
}
