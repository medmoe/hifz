// Reciting from memory: the text is hidden and appears as it is heard.
import { memo, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from "react";
import { carryLink } from "../carry";
import Celebration, { Sparkles } from "../Celebration";
import Icon from "../Icon";
import Mosaic from "../Mosaic";
import { countMemorized, type Progress } from "../progress";
import { loadText, splitBasmala, type QuranText } from "../quran";
import { useScrollAlong } from "../scrollAlong";
import { lastAyah, type Settings } from "../session";
import { SURAHS } from "../surahs";
import { text as textNow, useText, type Text } from "../text";
import { isWord } from "../timings";
import { CONGRATULATIONS_SECONDS, congratulations } from "./congratulations";
import type { CreateListener, Listener } from "./listener";
import { microphoneProblem } from "./problem";
import { Recitation, type Line } from "./recitation";

type Phase = "loading" | "ready" | "starting" | "reciting" | "finishing" | "failed";

interface Props {
  settings: Settings;
  progress: Progress;
  now: number;
  createListener: CreateListener;
  /** These ayat were recited completely from memory. */
  onRecited: (ayat: number[]) => void;
  onBack: () => void;
  onHome: () => void;
}

export default function SoloScreen(props: Props) {
  const t = useText();
  const { settings, progress, now, createListener } = props;
  const { surah, first } = settings;
  const last = lastAyah(settings);
  const { ayat } = SURAHS[surah - 1];
  const secure = window.isSecureContext;

  const listener = useRef<Listener | null>(null);
  const listening = useRef(false); // known at once, unlike the phase
  const [attempt, setAttempt] = useState(0); // counts up, to load again
  const [phase, setPhase] = useState<Phase>("loading");
  const [loaded, setLoaded] = useState(0); // 0 to 1
  const [error, setError] = useState("");
  const [text, setText] = useState<QuranText | null>(null);
  const [picked, setPicked] = useState(false); // an ayah was chosen on the mosaic
  const [sparkles, setSparkles] = useState(0);
  const [wasComplete, setWasComplete] = useState(() => countMemorized(progress, surah) === ayat);
  const [celebrated, setCelebrated] = useState(false);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  const bodies = useMemo(
    () =>
      new Map(
        Array.from({ length: last - first + 1 }, (_, i) => {
          const ayah = first + i;
          return [ayah, splitBasmala(surah, ayah, text?.get(`${surah}:${ayah}`) ?? "")] as const;
        }),
      ),
    [text, surah, first, last],
  );
  const recitation = useMemo(
    () =>
      new Recitation(
        [...bodies].map(([ayah, [, body]]) => ({ ayah, words: body.split(" ").filter(isWord) })),
      ),
    [bodies],
  );
  const lines = recitation.lines();
  const { current } = recitation;
  const currentLine = lines.find((l) => l.ayah === current);
  const again = lines.find((l) => l.status === "again");
  const latest = latestWord(lines, current);
  const page = useScrollAlong("[data-latest]", `${latest?.ayah}:${latest?.word}`);

  function stop() {
    if (!listening.current) return;
    listening.current = false;
    setPhase("finishing");
    listener.current!.stop();
  }

  function fail(message: string) {
    listening.current = false;
    listener.current?.close();
    setError(message);
    setPhase("failed");
  }

  const hear = useEffectEvent((words: string[], end: boolean) => {
    const done = recitation.hear(words, end);
    if (done.length) {
      props.onRecited(done);
      setSparkles((n) => n + 1);
    }
    if (end) setPhase("ready");
    else if (recitation.current === null) stop();
    redraw();
  });
  const onError = useEffectEvent(fail);
  const onHidden = useEffectEvent(() => document.hidden && stop());

  useEffect(() => {
    if (!secure) return;
    const created = createListener({
      onProgress: setLoaded,
      onReady: () => setPhase("ready"),
      onWords: ({ words }) => hear(words, false),
      onDone: (words) => hear(words, true),
      onError: (message) => onError(message),
    });
    listener.current = created;
    return () => {
      listening.current = false;
      created.close();
    };
  }, [createListener, attempt, secure]);

  useEffect(() => {
    let wanted = true;
    loadText().then(
      (t) => wanted && setText(t),
      () => wanted && onError(textNow().noText),
    );
    return () => {
      wanted = false;
    };
  }, [attempt]);

  // Phones cut off the microphone of a hidden page anyway.
  useEffect(() => {
    const listen = () => void onHidden();
    document.addEventListener("visibilitychange", listen);
    return () => document.removeEventListener("visibilitychange", listen);
  }, []);

  const complete = countMemorized(progress, surah) === ayat;

  useAwake(phase === "reciting");

  useEffect(() => {
    if (phase !== "reciting") return;
    page.current?.querySelector("[data-latest]")?.scrollIntoView({ block: "center" });
  }, [phase, page]);

  async function start(ayah?: number) {
    setError("");
    setPicked(false);
    setPhase("starting");
    congratulations.unlock();
    try {
      await listener.current!.start();
    } catch (e) {
      setError(microphoneProblem(e));
      setPhase("ready");
      return;
    }
    recitation.start(ayah);
    setWasComplete(complete);
    setCelebrated(false);
    listening.current = true;
    setPhase("reciting");
    if (document.hidden) stop();
  }

  function goTo(ayah: number) {
    if (ayah < first || ayah > last || !text) return;
    recitation.goTo(ayah);
    setPicked(true);
    redraw();
  }
  const latestGoTo = useRef(goTo);
  useEffect(() => {
    latestGoTo.current = goTo;
  });
  const [retry] = useState(() => (ayah: number) => latestGoTo.current(ayah));

  const retrying = !picked && again ? again.ayah : undefined;
  const startLabel =
    retrying !== undefined
      ? t.tryAyah(retrying)
      : current === null
        ? t.reciteAgain
        : current === first
          ? t.startReciting
          : t.goOn(current);
  const [headline, detail] = statusLine(t, phase, currentLine, lines);
  const recitedAll = lines.length === ayat && lines.every((l) => l.status === "done");
  const won =
    phase === "ready" && !celebrated && (recitedAll || (complete && !wasComplete));

  // By now the microphone is off, so it does not hear the melody.
  const goHome = useEffectEvent(props.onHome);
  useEffect(() => {
    if (!won) return;
    congratulations.play(() => goHome());
    // In case the phone does not play it.
    const timer = setTimeout(() => goHome(), (CONGRATULATIONS_SECONDS + 3) * 1000);
    return () => {
      clearTimeout(timer);
      congratulations.stop();
    };
  }, [won]);

  return (
    <main className="solo">
      <header className="top">
        <button className="round" aria-label={t.soloBack} onClick={props.onBack}>
          <Icon name="left" />
        </button>
        <h1>
          {t.surah(surah)}
          <small>{t.soloRange(first, last)}</small>
        </h1>
      </header>

      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}

      {!secure ? (
        <SecureAddress />
      ) : (
        <>
          <div className="solo-dome">
            <Mosaic
              surah={surah}
              count={ayat}
              progress={progress}
              now={now}
              first={first}
              last={last}
              selected={current ?? last}
              playing={phase === "reciting" ? current : null}
              onSelect={retry}
            />
            {sparkles > 0 && <Sparkles key={sparkles} />}
          </div>

          <section className="page" aria-label={t.recitation}>
            <div ref={page}>
              {text &&
                lines.map((line) => (
                  <AyahLine
                    key={line.ayah}
                    line={line}
                    basmala={bodies.get(line.ayah)![0]}
                    body={bodies.get(line.ayah)![1]}
                    latest={latest?.ayah === line.ayah ? latest.word : null}
                    onRetry={phase === "reciting" && line.ayah !== current ? retry : null}
                  />
                ))}
            </div>
          </section>
        </>
      )}

      <footer>
        <p>
          {t.wordsOnly}
        </p>
        <p>
          {t.voiceCredits()}
        </p>
      </footer>

      {secure && (
        <div className="player solo-bar">
          <div className="status" role="status">
            <strong>{headline}</strong>
            <span>{detail}</span>
          </div>
          <div className="solo-buttons">
            {(phase === "ready" || phase === "reciting") && text && currentLine && (
              <button
                className="wide"
                onClick={() => {
                  if (currentLine.shown) recitation.goTo(currentLine.ayah);
                  else recitation.show();
                  redraw();
                }}
              >
                {currentLine.shown ? t.hide : t.show(currentLine.ayah)}
              </button>
            )}
            {phase === "reciting" ? (
              <button className="big" onClick={stop}>
                {t.stop}
              </button>
            ) : phase === "failed" ? (
              <button
                className="big"
                onClick={() => {
                  setError("");
                  setLoaded(0);
                  setPhase("loading");
                  setAttempt((n) => n + 1);
                }}
              >
                {t.tryAgain}
              </button>
            ) : (
              <button
                className="big"
                disabled={phase !== "ready" || !text}
                onClick={() => void start(retrying)}
              >
                {phase === "loading"
                  ? t.gettingReady(Math.round(loaded * 100))
                  : phase === "ready"
                    ? startLabel
                    : t.oneMoment}
              </button>
            )}
          </div>
        </div>
      )}

      {won && (
        <Celebration
          surah={surah}
          again={wasComplete}
          leaving
          onHome={props.onHome}
          onClose={() => setCelebrated(true)}
        />
      )}
    </main>
  );
}

function statusLine(t: Text, phase: Phase, line: Line | undefined, lines: Line[]): [string, string] {
  if (phase === "failed") return [t.soloFailed, t.safe];
  if (phase === "reciting" && line) {
    if (line.states.includes("missed")) {
      return [t.tryAgain, t.wordMissing(line.ayah)];
    }
    if (line.shown) return [t.ayah(line.ayah), t.readThenHide];
    return [t.ayah(line.ayah), t.listening];
  }
  const done = lines.filter((l) => l.status === "done").length;
  if (done) return [t.of(done, lines.length), t.recitedCount];
  return [t.fromMemory, t.soloHint];
}

/** The word to keep in view: the last one heard, or where to begin. */
function latestWord(lines: Line[], current: number | null) {
  const at = lines.findIndex((l) => l.ayah === current);
  if (at < 0) return null;
  for (let i = Math.min(at + 2, lines.length - 1); i >= at; i--) {
    const word = lines[i].status === "done" ? -1 : lines[i].states.lastIndexOf("heard");
    if (word >= 0) return { ayah: lines[i].ayah, word };
  }
  return { ayah: lines[at].ayah, word: 0 };
}

interface AyahLineProps {
  line: Line;
  basmala: string;
  body: string;
  latest: number | null;
  onRetry: ((ayah: number) => void) | null;
}

const AyahLine = memo(function AyahLine({ line, basmala, body, latest, onRetry }: AyahLineProps) {
  const t = useText();
  const { ayah, status, states, shown } = line;
  const isVisible = (word: number) => shown || states[word] === "heard";
  let index = -1;
  return (
    <div role="group" aria-label={t.ayah(ayah)} className="solo-ayah">
      <small>
        {t.ayah(ayah)}
        {status === "done" && ` ${t.doneFromMemory}`}
        {status === "again" && onRetry && (
          <button onClick={() => onRetry(ayah)}>{t.tryAyah(ayah)}</button>
        )}
      </small>
      <div lang="ar" dir="rtl" className="quran">
        {basmala && <p className="basmala">{basmala}</p>}
        <p>
          {/* Pause marks come and go with the word before them. */}
          {body.split(" ").flatMap((token, i) => {
            const word = isWord(token);
            if (word) index++;
            const visible = isVisible(Math.max(0, index));
            if (!word && !visible) return [];
            const missed = word && states[index] === "missed";
            const part = (
              <span
                key={i}
                className={`solo-word${missed ? " missed" : ""}${visible ? "" : " hidden-word"}`}
                data-latest={(word && index === latest) || undefined}
              >
                {visible ? token : "•••"}
              </span>
            );
            return i ? [" ", part] : [part];
          })}
        </p>
      </div>
    </div>
  );
});

function SecureAddress() {
  const t = useText();
  const [link] = useState(() => carryLink(location.hostname));
  return (
    <section className="card">
      <h2>{t.secureTitle}</h2>
      <p>{t.secureWhy}</p>
      <p>{t.secureWarning}</p>
      <a className="big link" href={link}>
        {t.secureGo}
      </a>
    </section>
  );
}

/** Nobody touches the phone while reciting, so it would switch itself off. */
function useAwake(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let wanted = true;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock.request("screen").then(
      (l) => {
        if (wanted) lock = l;
        else void l.release();
      },
      () => {}, // for example when the battery is low
    );
    return () => {
      wanted = false;
      void lock?.release();
    };
  }, [active]);
}
