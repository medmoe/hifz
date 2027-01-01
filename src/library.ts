// The recitations kept on this device. Whatever is played is kept, and the
// ayat of a session can be saved beforehand.
import type { Voice } from "./session";
import { createStore } from "./store";
import type { Timings } from "./timings";
import { clipUrl } from "./track";

const CACHE = "hifz-recitations"; // public/sw.js must not delete it
const LANES = 4; // downloads at the same time

export interface Saving {
  surah: number;
  done: number;
  total: number;
}

interface State {
  available: boolean; // browsers have no such storage on plain http
  saved: ReadonlySet<string>; // addresses
  saving: Saving | null;
  error: string;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const clipUrls = (surah: number, first: number, last: number, voices: Voice[]) =>
  Array.from({ length: last - first + 1 }, (_, i) =>
    voices.map((voice) => clipUrl(voice, surah, first + i)),
  );

export class Library {
  readonly store = createStore<State>({
    available: false,
    saved: new Set(),
    saving: null,
    error: "",
  });
  private cache = this.open();
  private job: AbortController | null = null;

  /** From this device if possible, otherwise from the internet. */
  async load(url: string): Promise<ArrayBuffer> {
    const cache = await this.cache;
    const saved = await cache?.match(url).catch(() => undefined);
    if (saved) return saved.arrayBuffer();
    const data = await download(url);
    // When the device is full, the recitation simply is not kept.
    this.keep(url, data).catch(() => {});
    return data;
  }

  /** Saves what is missing of these ayat. A download already going on stops. */
  async save(surah: number, first: number, last: number, voices: Voice[]) {
    this.stop();
    const job = (this.job = new AbortController());
    // Asks the browser not to clear the storage when space runs low.
    void navigator.storage?.persist?.().catch(() => {});
    await this.cache;
    if (this.job !== job) return;
    const urls = clipUrls(surah, first, last, voices).flat();
    const missing = urls.filter((url) => !this.store.get().saved.has(url));
    const total = urls.length;
    let done = total - missing.length;
    this.change({ saving: { surah, done, total }, error: "" });
    const queue = missing.values(); // shared by the lanes
    const lane = async () => {
      for (const url of queue) {
        await this.keep(url, await download(url, job.signal));
        if (job.signal.aborted) return;
        this.change({ saving: { surah, done: ++done, total } });
      }
    };
    let error = "";
    try {
      await Promise.all(Array.from({ length: LANES }, lane));
    } catch (e) {
      const full = e instanceof DOMException && e.name === "QuotaExceededError";
      error = full
        ? "There is not enough space on this device."
        : "Not everything could be downloaded. Check your connection.";
    }
    if (this.job !== job) return; // stopped, or replaced by another download
    job.abort();
    this.job = null;
    this.change({ saving: null, error });
  }

  /** For a file that turned out to be damaged. */
  async forget(url: string) {
    await (await this.cache)?.delete(url);
    const saved = new Set(this.store.get().saved);
    if (saved.delete(url)) this.change({ saved });
  }

  stop() {
    this.job?.abort();
    this.job = null;
    this.change({ saving: null, error: "" });
  }

  async remove(surah: number) {
    if (this.store.get().saving?.surah === surah) this.stop();
    const cache = await this.cache;
    const urls = [...this.store.get().saved].filter((url) => isOf(surah, url));
    await Promise.all(urls.map((url) => cache?.delete(url)));
    const removed = new Set(urls);
    const saved = new Set([...this.store.get().saved].filter((url) => !removed.has(url)));
    this.change({ saved });
  }

  private async open(): Promise<Cache | null> {
    try {
      const cache = await globalThis.caches.open(CACHE);
      const saved = new Set((await cache.keys()).map((request) => request.url));
      this.change({ available: true, saved });
      return cache;
    } catch {
      return null; // plain http, or storage blocked
    }
  }

  private async keep(url: string, data: ArrayBuffer) {
    const cache = await this.cache;
    if (!cache) return;
    await cache.put(url, new Response(data, { headers: { "content-type": "audio/mpeg" } }));
    this.change({ saved: new Set(this.store.get().saved).add(url) });
  }

  private change(part: Partial<State>) {
    this.store.set({ ...this.store.get(), ...part });
  }
}

const isOf = (surah: number, url: string) =>
  url.split("/").at(-1)!.startsWith(String(surah).padStart(3, "0"));

async function download(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  for (const delay of [1000, 3000, 0]) {
    try {
      const response = await fetch(url, { signal });
      // An error page must never be kept as a recitation.
      const isSound = response.headers.get("content-type")?.startsWith("audio/");
      if (response.ok && isSound) return await response.arrayBuffer();
    } catch {
      // Offline or interrupted: try again below.
    }
    signal?.throwIfAborted();
    if (delay) await wait(delay);
  }
  throw new Error("The recitation could not be downloaded. Check your connection.");
}

/** How many of these ayat are here in all of these voices. */
export const savedAyat = (
  saved: ReadonlySet<string>,
  surah: number,
  first: number,
  last: number,
  voices: Voice[],
): number =>
  clipUrls(surah, first, last, voices).filter((urls) => urls.every((url) => saved.has(url))).length;

/** Roughly, from the length of the recitations: 192 and 128 kbit/s. The
 * Muallim files end with a pause of about 3 s after the last word. */
export function estimateBytes(timings: Timings, first: number, last: number, voices: Voice[]): number {
  let bytes = 0;
  for (let i = first - 1; i < last; i++) {
    if (voices.includes("abdul_basit")) bytes += (timings.abdul_basit[i]?.at(-1) ?? 0) * 24.5;
    if (voices.includes("husary")) bytes += ((timings.husary[i]?.at(-1) ?? 0) + 3000) * 16;
  }
  return bytes;
}

export const library = new Library();
