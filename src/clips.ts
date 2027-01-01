// Fetches and decodes recitations, keeping only what is needed soon.
import { library } from "./library";
import { clipUrl, decode, SAMPLE_RATE, VOICES, type Voice } from "./track";

const MAX_DECODED = 10 * 60 * SAMPLE_RATE; // samples, about 40 MB

export class Clips {
  private files = new Map<string, Promise<ArrayBuffer>>();
  private decoded = new Map<string, Int16Array>(); // least recently used first

  /** Starts fetching these ayat and forgets all other files. */
  want(surah: number, ayat: number[]) {
    const urls = new Set(ayat.flatMap((ayah) => VOICES.map((v) => clipUrl(v, surah, ayah))));
    for (const url of this.files.keys()) if (!urls.has(url)) this.files.delete(url);
    // A failure is reported when the ayah is about to be played.
    for (const url of urls) this.file(url).catch(() => {});
  }

  async get(voice: Voice, surah: number, ayah: number): Promise<Int16Array> {
    const url = clipUrl(voice, surah, ayah);
    let samples = this.decoded.get(url);
    if (!samples) {
      // A damaged file is fetched once more.
      samples = (await this.read(url)) ?? (await this.read(url));
      if (!samples) throw new Error("This recitation is damaged. Please try again later.");
    }
    this.decoded.delete(url);
    this.decoded.set(url, samples);
    this.trim();
    return samples;
  }

  /** Undefined, and forgotten on this device, if it is not a proper sound. */
  private async read(url: string): Promise<Int16Array | undefined> {
    const file = await this.file(url);
    try {
      // Decoding empties the buffer it is given, so hand it a copy.
      return await decode(file.slice(0));
    } catch {
      this.files.delete(url);
      await library.forget(url);
      return undefined;
    }
  }

  private trim() {
    let total = 0;
    for (const samples of this.decoded.values()) total += samples.length;
    for (const [url, samples] of this.decoded) {
      if (total <= MAX_DECODED) break;
      this.decoded.delete(url);
      total -= samples.length;
    }
  }

  private file(url: string): Promise<ArrayBuffer> {
    let file = this.files.get(url);
    if (!file) {
      file = library.load(url);
      this.files.set(url, file);
      file.catch(() => {
        if (this.files.get(url) === file) this.files.delete(url);
      });
    }
    return file;
  }
}
