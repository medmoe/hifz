// Build step 1: does playback survive a locked iPhone screen?
import { useEffect, useRef, useState } from "react";
import { buildTrack, loadClips, type Clip, type Segment } from "./track";

const SURAH = 112;
const AYAT = 4;
const PASSES = 4;
const ALL_PASSES = Array.from({ length: PASSES }, (_, i) => i + 1);

type Method = "passes" | "session";
const METHODS: Record<Method, { name: string; hint: string }> = {
  passes: { name: "Test A", hint: "a new track for each pass" },
  session: { name: "Test B", hint: "the whole session as one track" },
};

interface LoadedTrack {
  url: string;
  segments: Segment[];
  duration: number;
}

const clock = () => new Date().toLocaleTimeString("en-GB");

export default function AudioTest() {
  const audio = useRef<HTMLAudioElement>(null);
  const clips = useRef<Clip[]>([]);
  const tracks = useRef<LoadedTrack[]>([]);
  const run = useRef({ method: "passes" as Method, index: 0, startedAt: 0, endedAt: 0 });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [method, setMethod] = useState<Method | null>(null);
  const [paused, setPaused] = useState(true);
  const [segment, setSegment] = useState<Segment | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const note = (text: string) =>
    setLog((lines) => [
      ...lines,
      `${clock()}  ${document.hidden ? "[locked/hidden] " : ""}${text}`,
    ]);

  useEffect(() => {
    let current = true;
    setError("");
    loadClips(SURAH, 1, AYAT).then(
      (loaded) => {
        if (!current) return;
        clips.current = loaded;
        setReady(true);
      },
      (e: unknown) => current && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  useEffect(() => {
    const onVisibility = () => note(document.hidden ? "screen locked or app left" : "screen back");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  function playTrack(index: number) {
    const element = audio.current!;
    run.current.index = index;
    element.src = tracks.current[index].url;
    element.play().catch((e: Error) => {
      // Starting another test interrupts this one; that is not a failure.
      if (e.name !== "AbortError") note(`PLAY REFUSED: ${e.name} ${e.message}`);
    });
  }

  function start(chosen: Method) {
    tracks.current.forEach((t) => URL.revokeObjectURL(t.url));
    const groups = chosen === "session" ? [ALL_PASSES] : ALL_PASSES.map((p) => [p]);
    tracks.current = groups.map((passes) => {
      const { wav, segments, duration } = buildTrack(clips.current, passes, PASSES);
      const url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
      return { url, segments, duration };
    });
    run.current = { method: chosen, index: 0, startedAt: Date.now(), endedAt: 0 };
    setMethod(chosen);
    setSegment(null);
    setLog([]);
    note(`${METHODS[chosen].name} started`);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "Al-Ikhlas",
        artist: `Hifz ${METHODS[chosen].name}`,
      });
    }
    playTrack(0);
  }

  function onPlaying() {
    setPaused(false);
    const { index, endedAt } = run.current;
    if (!endedAt) return;
    const gap = ((Date.now() - endedAt) / 1000).toFixed(1);
    note(`pass ${index + 1} started, ${gap} s after the previous one`);
    run.current.endedAt = 0;
  }

  function onEnded() {
    const { index, startedAt } = run.current;
    if (index + 1 < tracks.current.length) {
      run.current.endedAt = Date.now();
      playTrack(index + 1);
      return;
    }
    const length = tracks.current.reduce((sum, t) => sum + t.duration, 0);
    const took = (Date.now() - startedAt) / 1000;
    note(`FINISHED: took ${took.toFixed(0)} s, audio is ${length.toFixed(0)} s`);
  }

  function onPause() {
    setPaused(true);
    // Browsers also fire "pause" at the natural end of a track.
    if (!audio.current!.ended) note(`paused at ${audio.current!.currentTime.toFixed(0)} s`);
  }

  function onTimeUpdate() {
    const now = audio.current!.currentTime;
    const track = tracks.current[run.current.index];
    setSegment(track?.segments.findLast((s) => s.start <= now) ?? null);
  }

  function togglePause() {
    const element = audio.current!;
    if (element.paused) element.play().catch((e: Error) => note(`PLAY REFUSED: ${e.message}`));
    else element.pause();
  }

  return (
    <main>
      <h1>Hifz audio test</h1>
      <p>
        Surah Al-Ikhlas, {PASSES} passes, under 3 minutes per test. Al-Husary gets quieter each
        pass and is silent on the last.
      </p>
      <ol>
        <li>Turn the volume up and start Test A.</li>
        <li>Lock the phone within the first pass, and leave it locked for 3 minutes.</li>
        <li>Unlock, take a screenshot of the report, then do the same with Test B.</li>
      </ol>

      {error && (
        <p role="alert">
          Could not load the recitation: {error}{" "}
          <button onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </p>
      )}
      {(Object.keys(METHODS) as Method[]).map((m) => (
        <button key={m} className="start" disabled={!ready} onClick={() => start(m)}>
          <strong>{ready || error ? `Start ${METHODS[m].name}` : "Loading…"}</strong>
          <span>{METHODS[m].hint}</span>
        </button>
      ))}

      {method && (
        <section>
          <h2>{METHODS[method].name}</h2>
          <p className="now">
            {segment
              ? `Pass ${segment.pass} of ${PASSES}, ayah ${segment.ayah}: ${
                  segment.voice === "husary"
                    ? `Al-Husary at ${Math.round(segment.gain * 100)}%`
                    : "Abdul Basit"
                }`
              : "Starting…"}
          </p>
          <button onClick={togglePause}>{paused ? "Play" : "Pause"}</button>
          <h2>Report</h2>
          <pre>{log.join("\n")}</pre>
        </section>
      )}
      <audio
        ref={audio}
        onPlaying={onPlaying}
        onEnded={onEnded}
        onPause={onPause}
        onTimeUpdate={onTimeUpdate}
        onError={() => note(`AUDIO ERROR: ${audio.current?.error?.message || "unknown"}`)}
      />
    </main>
  );
}
