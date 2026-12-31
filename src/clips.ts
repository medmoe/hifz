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
      // Decoding empties the buffer it is given, so hand it a copy.
      samples = await decode((await this.file(url)).slice(0));
    }
    this.decoded.delete(url);
    this.decoded.set(url, samples);
    this.trim();
    return samples;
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
