// Someone recites a range of ayat from memory. Which are done, and which need
// another try? Kept apart from React, the microphone and the clock.
import { distance, Follower, type WordState } from "./follow";

// The recognizer reports about five times a second and may still change its
// mind, so something has to hold for a number of reports before it counts.

/** For an ayah that was heard completely: one second. */
export const SETTLED = 5;

/** For a missed word: six seconds. Mistakes of the recognizer took up to five
 * seconds to be corrected in our trial, and nobody should be told to try again
 * after reciting well. */
export const CERTAIN = 30;

// The ayah being recited and the next two, to notice when one is skipped.
const WINDOW = 3;

export interface Verse {
  ayah: number;
  words: string[];
}

export interface Line {
  ayah: number;
  /** "done": recited completely with the text hidden. "again": it was passed
   * with a word missing or with the text shown. */
  status: "waiting" | "done" | "again";
  states: WordState[];
  shown: boolean; // the reciter asked to see the text
}

export class Recitation {
  private readonly verses: Verse[];
  private view: Line[];
  private at: number | null = 0; // index of the current ayah, null at the end
  private heard: string[] = [];
  private base = 0; // heard words before this belong to earlier ayat
  private follower: { key: string; follower: Follower } | null = null;
  private reports = 0;
  /** Since which report something has held without interruption. */
  private since = new Map<string, number>();

  constructor(verses: Verse[]) {
    this.verses = verses.filter((v) => v.words.length);
    this.view = this.verses.map(blank);
    if (!this.verses.length) this.at = null;
  }

  /** The ayah being recited, or null when the end has been reached. */
  get current(): number | null {
    return this.at === null ? null : this.verses[this.at].ayah;
  }

  lines = (): Line[] => this.view;

  /** The microphone starts anew: at this ayah, or where the last recitation
   * stopped, or from the beginning if that was the end. */
  start(ayah?: number) {
    this.heard = [];
    this.base = 0;
    if (ayah === undefined && this.at === null) {
      this.view = this.verses.map(blank);
      this.at = this.verses.length ? 0 : null;
    }
    // What is still to be recited must not be readable from an earlier attempt.
    this.view.forEach((line, i) => {
      if (line.status !== "done") this.hide(i);
    });
    this.goTo(ayah ?? this.current ?? this.verses[0]?.ayah);
  }

  /** Recites this ayah from its beginning, with the text hidden. */
  goTo(ayah: number) {
    const index = this.verses.findIndex((v) => v.ayah === ayah);
    if (index < 0) return;
    this.at = index;
    this.base = this.heard.length;
    this.hide(index);
    this.change(index, { status: "waiting" });
    this.since.clear();
  }

  /** Shows the text of the current ayah, which then does not count. */
  show() {
    if (this.at !== null) this.change(this.at, { shown: true });
  }

  /** Takes all words heard since start() and returns the ayat that are now
   * done. The last call, when the microphone is off, does not wait. */
  hear(heard: string[], last = false): number[] {
    this.base = moved(this.heard, heard, this.base);
    this.heard = heard;
    this.reports++;
    const done: number[] = [];
    const certain = (what: string, now: boolean, reports: number) =>
      this.holds(what, now, last ? 1 : reports);
    while (this.at !== null) {
      const at = this.at;
      const window = this.window(at);
      const { states, ends } = this.align(window);
      let from = 0;
      const parts = window.map((i) => {
        const part = states.slice(from, (from += this.verses[i].words.length));
        const visible = part.map((state, w) =>
          certain(`missed ${i} ${w}`, state === "missed", CERTAIN) || state !== "missed"
            ? state
            : "waiting",
        );
        if (visible.join() !== this.view[i].states.join()) this.change(i, { states: visible });
        return part;
      });
      const [now, next, afterNext] = parts;
      const [complete] = parts.map((part, k) => {
        const all = part.every((s) => s === "heard");
        return { all, certain: certain(`complete ${window[k]}`, all, SETTLED) };
      });
      const passed =
        !complete.all && (next?.at(-1) === "heard" || !!afterNext?.some((s) => s === "heard"));
      if (!certain(`passed ${at}`, passed, CERTAIN) && !complete.certain) {
        if (last && now.includes("missed")) this.change(at, { status: "again" });
        break;
      }
      const counts = complete.all && !this.view[at].shown;
      this.change(at, { status: counts ? "done" : "again" });
      if (counts) done.push(this.verses[at].ayah);
      this.base += Math.max(0, ...ends.slice(0, now.length));
      this.at = this.window(at + 1)[0] ?? null;
    }
    return done;
  }

  /** The next few ayat that are not done yet. */
  private window(from: number): number[] {
    const result: number[] = [];
    for (let i = from; i < this.verses.length && result.length < WINDOW; i++) {
      if (this.view[i].status !== "done") result.push(i);
    }
    return result;
  }

  private align(window: number[]) {
    const key = window.join();
    if (this.follower?.key !== key) {
      this.follower = { key, follower: new Follower(window.flatMap((i) => this.verses[i].words)) };
    }
    return this.follower.follower.update(this.heard.slice(this.base));
  }

  /** Whether this is so now and has been for a number of reports. */
  private holds(what: string, now: boolean, reports: number): boolean {
    if (!now) this.since.delete(what);
    else if (!this.since.has(what)) this.since.set(what, this.reports);
    return now && this.reports - this.since.get(what)! + 1 >= reports;
  }

  private hide(index: number) {
    this.change(index, { states: blank(this.verses[index]).states, shown: false });
  }

  private change(index: number, part: Partial<Line>) {
    this.view = this.view.map((line, i) => (i === index ? { ...line, ...part } : line));
  }
}

const blank = ({ ayah, words }: Verse): Line => ({
  ayah,
  status: "waiting",
  states: words.map(() => "waiting"),
  shown: false,
});

/** Where a position in the old words is now. The recognizer may join or divide
 * recent words differently later on, which shifts everything after them. */
function moved(old: string[], now: string[], position: number): number {
  let same = 0;
  while (same < position && old[same] === now[same]) same++;
  if (same === position) return position;
  const before = old.slice(same, position).join("");
  let best = same;
  let least = Infinity;
  for (let end = same; end <= Math.min(now.length, position + 3); end++) {
    const difference = distance(before, now.slice(same, end).join(""));
    if (difference < least) [best, least] = [end, difference];
  }
  return best;
}
