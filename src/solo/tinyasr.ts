// A thin wrapper around Telegram's TinyASR (see scripts/fetch_asr.mjs).
interface Exports {
  memory: WebAssembly.Memory;
  tinyasr_alloc(n: number): number;
  tinyasr_dealloc(p: number, n: number): void;
  tinyasr_clock(): number;
  tinyasr_load(a: number, an: number, v: number, vn: number, err: number, n: number): number;
  tinyasr_session_new(
    models: number,
    lang: number,
    clock: number,
    beam: number,
    lowCpu: number,
    err: number,
    n: number,
  ): number;
  tinyasr_session_push(session: number, pcm: number, n: number): number;
  tinyasr_session_finish(session: number): number;
  tinyasr_session_free(session: number): void;
}

interface Word {
  text: string;
}
type Event =
  | { type: "commit" | "replace"; words: Word[] }
  | { type: "partial"; open?: Word[]; tail?: Word[] }
  | { type: "eou" };

export const RATE = 16000;
const ERROR_SIZE = 512;

export class TinyAsr {
  private readonly wasm: Exports;
  private readonly models: number;
  private readonly language: number;
  private readonly error: number;
  private session = 0;
  private committed: string[] = [];
  private open: string[] = [];

  constructor(module: WebAssembly.Module, model: Uint8Array, vad: Uint8Array) {
    const now = () => performance.now() / 1000;
    this.wasm = new WebAssembly.Instance(module, { env: { now } }).exports as unknown as Exports;
    this.error = this.wasm.tinyasr_alloc(ERROR_SIZE);
    const [a, v] = [this.put(model), this.put(vad)];
    this.models = this.wasm.tinyasr_load(a, model.length, v, vad.length, this.error, ERROR_SIZE);
    // The library keeps its own copy.
    this.wasm.tinyasr_dealloc(a, model.length);
    this.wasm.tinyasr_dealloc(v, vad.length);
    if (!this.models) throw new Error(this.text(this.error));
    this.language = this.put(new TextEncoder().encode("ar\0"));
  }

  start() {
    this.end();
    this.committed = [];
    this.open = [];
    const { wasm } = this;
    this.session = wasm.tinyasr_session_new(
      this.models,
      this.language,
      wasm.tinyasr_clock(),
      0, // the usual beam width
      1, // low_cpu: 1.4 times faster, with the same words in our trial
      this.error,
      ERROR_SIZE,
    );
    if (!this.session) throw new Error(this.text(this.error));
  }

  /** Takes 16 kHz sound and returns all words heard so far. */
  push(pcm: Float32Array): string[] {
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    const p = this.put(bytes);
    const events = this.text(this.wasm.tinyasr_session_push(this.session, p, pcm.length));
    this.wasm.tinyasr_dealloc(p, bytes.length);
    return this.read(events);
  }

  finish(): string[] {
    const words = this.read(this.text(this.wasm.tinyasr_session_finish(this.session)));
    this.end();
    return words;
  }

  private end() {
    if (this.session) this.wasm.tinyasr_session_free(this.session);
    this.session = 0;
  }

  private read(json: string): string[] {
    for (const event of JSON.parse(json || "[]") as Event[]) {
      if (event.type === "partial") {
        this.open = [...(event.open ?? []), ...(event.tail ?? [])].map((w) => w.text);
      } else if (event.type !== "eou") {
        const words = event.words.map((w) => w.text);
        this.committed = event.type === "commit" ? [...this.committed, ...words] : words;
        this.open = [];
      }
    }
    return [...this.committed, ...this.open];
  }

  private put(bytes: Uint8Array): number {
    const p = this.wasm.tinyasr_alloc(bytes.length);
    // The memory can move whenever something is allocated, so look it up anew.
    new Uint8Array(this.wasm.memory.buffer).set(bytes, p);
    return p;
  }

  private text(p: number): string {
    if (!p) return "";
    const memory = new Uint8Array(this.wasm.memory.buffer);
    return new TextDecoder().decode(memory.slice(p, memory.indexOf(0, p)));
  }
}
