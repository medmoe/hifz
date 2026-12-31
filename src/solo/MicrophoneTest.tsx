// A test page: does live voice recognition work on this phone?
import { useEffect, useMemo, useRef, useState } from "react";
import { loadText, splitBasmala, type QuranText } from "../quran";
import { SURAHS } from "../surahs";
import { isWord } from "../timings";
import { follow } from "./follow";
import type { CreateListener, Listener } from "./listener";

const CHOICES = [112, 1, 108, 103, 113, 114, 110];
const AFTER_LAST_WORD_MS = 1500;

type Phase = "loading" | "ready" | "reciting" | "finishing" | "done";

function microphoneProblem(e: unknown): string {
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return "The microphone is not allowed. Allow it for this page, then try again.";
  }
  return `The microphone could not be used: ${e instanceof Error ? e.message : String(e)}`;
}

export default function MicrophoneTest({ createListener }: { createListener: CreateListener }) {
  const listener = useRef<Listener | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [text, setText] = useState<QuranText | null>(null);
  const [surah, setSurah] = useState(CHOICES[0]);
  const [heard, setHeard] = useState<string[]>([]);
  const [speed, setSpeed] = useState(0);
  const [longestDelay, setLongestDelay] = useState(0);
  const [loaded, setLoaded] = useState("");

  useEffect(() => {
    loadText().then(setText, (e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    const current = createListener({
      onProgress: setProgress,
      onReady: ({ seconds, build }) => {
        setLoaded(`${seconds.toFixed(1)} s (${build})`);
        setPhase("ready");
      },
      onWords: (h) => {
        setHeard(h.words);
        setSpeed(h.speed);
        setLongestDelay((longest) => Math.max(longest, h.delay));
      },
      onDone: (words) => {
        setHeard(words);
        setPhase("done");
      },
      onError: setError,
    });
    listener.current = current;
    return () => current.close();
  }, [createListener]);

  const ayat = useMemo(
    () =>
      Array.from({ length: SURAHS[surah - 1].ayat }, (_, i) =>
        splitBasmala(surah, i + 1, text?.get(`${surah}:${i + 1}`) ?? "")[1]
          .split(" ")
          .filter(isWord),
      ).filter((words) => words.length),
    [surah, text],
  );
  const states = useMemo(() => follow(ayat.flat(), heard), [ayat, heard]);
  const count = states.filter((s) => s === "heard").length;
  const finished = states.length > 0 && states.at(-1) === "heard";

  function stop() {
    setPhase("finishing");
    listener.current!.stop();
  }

  useEffect(() => {
    if (phase !== "reciting" || !finished) return;
    const timer = setTimeout(stop, AFTER_LAST_WORD_MS);
    return () => clearTimeout(timer);
  }, [phase, finished]);

  async function start() {
    setError("");
    setHeard([]);
    setSpeed(0);
    setLongestDelay(0);
    try {
      await listener.current!.start();
      setPhase("reciting");
    } catch (e) {
      setError(microphoneProblem(e));
    }
  }

  let index = -1;
  return (
    <main className="solo">
      <h1>Microphone test</h1>
      <p>
        Recite from memory. Each word appears when it is heard. Your voice stays on this device and
        is not saved.
      </p>
      <select
        aria-label="Surah"
        value={surah}
        disabled={phase === "reciting" || phase === "finishing"}
        onChange={(e) => {
          setSurah(Number(e.target.value));
          setHeard([]);
          if (phase === "done") setPhase("ready");
        }}
      >
        {CHOICES.map((s) => (
          <option key={s} value={s}>
            {s}. {SURAHS[s - 1].name}
          </option>
        ))}
      </select>

      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}

      <section className="page" aria-label="Recitation">
        <div lang="ar" dir="rtl" className="quran">
          {ayat.map((words, a) => (
            <p key={a}>
              {words.flatMap((word, i) => {
                const state = states[++index];
                const shown = state === "heard" || (state === "missed" && phase === "done");
                return [
                  <span key={i} className={shown ? `solo-word ${state}` : "solo-word hidden-word"}>
                    {shown ? word : "•••"}
                  </span>,
                  " ",
                ];
              })}
            </p>
          ))}
        </div>
      </section>

      {phase === "reciting" ? (
        <button className="big" onClick={stop}>
          Stop
        </button>
      ) : (
        <button
          className="big"
          disabled={phase === "loading" || phase === "finishing" || !text}
          onClick={() => void start()}
        >
          {phase === "loading"
            ? `Getting ready ${Math.round(progress * 100)}%`
            : phase === "finishing"
              ? "One moment…"
              : "Start reciting"}
        </button>
      )}

      {phase === "done" && (
        <section className="card" aria-label="Report">
          <h2>
            {count} of {states.length} words heard
          </h2>
          <ul>
            <li>Speed: {speed.toFixed(1)} times real time</li>
            <li>Longest delay: {longestDelay.toFixed(1)} s</li>
            <li>Loading took {loaded}</li>
            <li>
              What it heard: <span dir="rtl">{heard.join(" ")}</span>
            </li>
          </ul>
        </section>
      )}
      <footer>
        Voice recognition: <a href="https://github.com/dkaraush/tinyasr">TinyASR</a> (Apache 2.0)
        with <a href="https://github.com/snakers4/silero-vad">Silero VAD</a> (MIT). Quran text:{" "}
        <a href="https://tanzil.net">Tanzil Project</a>.
      </footer>
    </main>
  );
}
