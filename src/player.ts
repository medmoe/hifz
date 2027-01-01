// Plays a session: one joined track per pass, the next one prepared while the
// current one plays. Kept outside React so re-rendering never touches sound.
import { Clips } from "./clips";
import {
  firstStep,
  lastAyah,
  neighbour,
  nextStep,
  samePass,
  sameStep,
  stepForAyah,
  voicesOf,
  type Settings,
  type Step,
} from "./session";
import { SURAHS } from "./surahs";
import {
  buildTrack,
  partLength,
  SAMPLE_RATE,
  silentWav,
  type Part,
  type Segment,
  type Track,
} from "./track";

const MAX_TRACK = 5 * 60 * SAMPLE_RATE; // longer passes are split between ayat
const AYAT_AHEAD = 20;
const SETTLE_MS = 400; // wait for several quick taps on + or -

export interface PlayerState {
  status: "idle" | "loading" | "playing" | "paused" | "finished" | "error";
  segment: Segment | null;
  passes: number;
  error: string;
}

const IDLE: PlayerState = { status: "idle", segment: null, passes: 0, error: "" };

export class Player {
  private audio = new Audio();
  private clips = new Clips();
  private silence = URL.createObjectURL(new Blob([silentWav()], { type: "audio/wav" }));
  private state = IDLE;
  private listeners = new Set<() => void>();
  private job = 0; // raised to abandon work that is no longer wanted
  private timer = 0;
  private track: Track | null = null;
  private url = ""; // of the latest track, released when the next one starts
  private upcoming: Promise<Track> | null = null;
  private resumeAt: Step | null = null;

  constructor(private settings: Settings) {
    document.body.append(this.audio);
    const { audio } = this;
    audio.addEventListener("playing", () => this.track && this.set({ status: "playing" }));
    audio.addEventListener("pause", () => {
      // Also fired at the natural end of a track, which is not a pause.
      if (this.track && audio.paused && !audio.ended) this.set({ status: "paused" });
    });
    audio.addEventListener("timeupdate", () => this.follow());
    audio.addEventListener("ended", () => this.track && void this.advance());
    audio.addEventListener("error", () => {
      if (this.track) this.fail(new Error("This device could not play the recitation."));
    });
    if ("mediaSession" in navigator) {
      const session = navigator.mediaSession;
      session.setActionHandler("play", () => {
        const { status } = this.state;
        if (status !== "playing" && status !== "loading") this.toggle();
      });
      session.setActionHandler("pause", () => this.audio.pause());
      session.setActionHandler("nexttrack", () => this.jump(1));
      session.setActionHandler("previoustrack", () => this.jump(-1));
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  /** What is sounding right now, more precisely than the state's updates. */
  position(): { segment: Segment; ms: number } | null {
    const now = this.audio.currentTime;
    const segment = this.track?.segments.findLast((s) => s.start <= now);
    return segment ? { segment, ms: (now - segment.start) * 1000 } : null;
  }

  /** Stops, for example because someone else is going to use the app. */
  reset(settings: Settings) {
    this.settings = settings;
    this.stop();
  }

  /** A new range starts over, and a new reciter takes over at the same ayah.
   * Other changes apply from the next pass. */
  update(settings: Settings) {
    const old = this.settings;
    this.settings = settings;
    const newRange =
      old.surah !== settings.surah ||
      old.first !== settings.first ||
      old.count !== settings.count ||
      old.cumulative !== settings.cumulative;
    if (newRange) {
      const active = this.state.status === "playing" || this.state.status === "loading";
      this.stop();
      if (active) {
        this.set({ status: "loading" });
        this.timer = window.setTimeout(() => void this.playFrom(firstStep(settings)), SETTLE_MS);
      }
    } else if (old.reciter !== settings.reciter) {
      this.changeReciter();
    } else if (this.track) {
      const last = this.track.segments.at(-1)!.step;
      if (last.rep === old.each) last.rep = settings.each; // this ayah is done
      this.prepareNext();
    }
  }

  private changeReciter() {
    const { status, segment, passes } = this.state;
    if (status !== "playing" && status !== "loading" && status !== "paused") return;
    const at =
      (status === "loading" ? this.resumeAt : segment?.step) ?? firstStep(this.settings);
    this.stop();
    this.resumeAt = at;
    if (status === "paused") {
      // Stays paused on this ayah; the new track is made when play is pressed.
      this.set({ status, segment, passes });
    } else {
      this.set({ status: "loading" });
      this.timer = window.setTimeout(() => void this.playFrom(at), SETTLE_MS);
    }
  }

  /** Call from a tap: browsers only allow sound to begin that way. */
  toggle() {
    const { status } = this.state;
    if (status === "playing") this.audio.pause();
    else if (status === "paused" && this.track) this.resume();
    else if (status === "loading") this.stop();
    else {
      this.unlock();
      void this.playFrom(this.resumeAt ?? firstStep(this.settings));
    }
  }

  jump(direction: 1 | -1) {
    const now = this.currentStep();
    if (!now) return;
    const target = neighbour(this.settings, now, direction) ?? (direction < 0 ? now : null);
    if (target) this.goTo({ ...target });
  }

  /** Recites this ayah of the range now, going on from there. */
  playAyah(ayah: number) {
    this.goTo(stepForAyah(ayah, this.currentStep() ?? firstStep(this.settings)));
  }

  /** What is being played. Paused, there may be no track (see changeReciter). */
  private currentStep(): Step | null {
    const known = this.track || this.state.status === "paused";
    return (known && this.state.segment?.step) || null;
  }

  pause() {
    if (this.state.status === "loading") this.stop();
    else this.audio.pause();
  }

  private goTo(target: Step) {
    const inTrack = this.track?.segments.find((s) => sameStep(s.step, target));
    if (inTrack) {
      this.audio.currentTime = inTrack.start;
      this.follow();
      if (this.audio.paused) this.resume();
    } else {
      this.unlock();
      void this.playFrom(target);
    }
  }

  private resume() {
    this.audio.play().catch((e: Error) => {
      if (e.name !== "AbortError") this.set({ status: "paused" });
    });
  }

  private unlock() {
    this.track = null;
    this.audio.src = this.silence;
    this.audio.play().catch(() => {});
  }

  private stop() {
    this.job++;
    clearTimeout(this.timer);
    this.track = null;
    this.upcoming = null;
    this.resumeAt = null;
    this.audio.pause();
    this.set(IDLE);
  }

  private async playFrom(step: Step) {
    const job = ++this.job;
    this.track = null;
    this.upcoming = null;
    this.resumeAt = step;
    this.set({ status: "loading", error: "" });
    try {
      const track = await this.build(step);
      if (job === this.job) this.start(track);
    } catch (e) {
      if (job === this.job) this.fail(e);
    }
  }

  private start(track: Track) {
    URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(new Blob([track.wav], { type: "audio/wav" }));
    this.track = track;
    this.audio.src = this.url;
    this.set({ segment: track.segments[0], passes: track.passes });
    this.resume();
    this.describe();
    this.prepareNext();
  }

  private prepareNext() {
    const next = nextStep(this.settings, this.track!.segments.at(-1)!.step);
    this.upcoming = next && this.build(next);
    this.upcoming?.catch(() => {}); // reported by advance(), if it gets there
    this.resumeAt = next;
  }

  private async advance() {
    const job = this.job;
    const upcoming = this.upcoming;
    if (!upcoming) {
      this.track = null;
      this.resumeAt = null;
      this.set({ status: "finished" });
      return;
    }
    // Usually the track is ready, and "loading" would only flash by.
    const slow = setTimeout(() => job === this.job && this.set({ status: "loading" }), 300);
    try {
      const track = await upcoming;
      if (job !== this.job) return;
      // The settings may have changed while waiting.
      if (upcoming !== this.upcoming) return void this.advance();
      this.start(track);
    } catch {
      // The preparation failed, maybe minutes ago: try once more now.
      if (job === this.job && this.resumeAt) void this.playFrom(this.resumeAt);
    } finally {
      clearTimeout(slow);
    }
  }

  /** The track from this step to the end of its pass, or to the length limit. */
  private async build(from: Step): Promise<Track> {
    const { settings, clips } = this;
    const voices = voicesOf(settings);
    clips.want(settings.surah, ayatAhead(settings, from), voices);
    const parts: Part[] = [];
    let length = 0;
    let step: Step | null = from;
    while (step && samePass(step, from) && length < MAX_TRACK) {
      const { ayah }: Step = step;
      const recitations = await Promise.all(
        voices.map(async (voice) => ({
          voice,
          samples: await clips.get(voice, settings.surah, ayah),
        })),
      );
      const part: Part = { step, recitations };
      parts.push(part);
      length += partLength(part, settings);
      step = nextStep(settings, step);
    }
    return buildTrack(parts, settings);
  }

  private follow() {
    const segment = this.position()?.segment;
    if (segment && segment !== this.state.segment) this.set({ segment });
  }

  private describe() {
    if (!("mediaSession" in navigator) || !this.track) return;
    const { surah, first, count } = this.settings;
    const { pass } = this.track.segments[0].step;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `${SURAHS[surah - 1].name} ${first}${count > 1 ? `-${lastAyah(this.settings)}` : ""}`,
      artist: `Pass ${pass} of ${this.track.passes}`,
      album: "Hifz",
    });
  }

  private fail(e: unknown) {
    this.job++;
    this.track = null;
    this.audio.pause();
    this.set({ status: "error", error: e instanceof Error ? e.message : String(e) });
  }

  private set(change: Partial<PlayerState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}

/** The next few ayat, starting over at the beginning of the range. */
export function ayatAhead(s: Settings, from: Step): number[] {
  const end = Math.min(from.end + 1, lastAyah(s)); // a cumulative stage grows by one
  const size = end - s.first + 1;
  return Array.from(
    { length: Math.min(size, AYAT_AHEAD) },
    (_, i) => s.first + ((from.ayah - s.first + i) % size),
  );
}
