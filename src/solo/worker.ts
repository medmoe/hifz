// Runs the recognizer apart from the page, so the screen stays responsive.
// The voice never leaves the device: only the model is downloaded.
import type { FromWorker, ToWorker } from "./messages";
import { RATE, TinyAsr } from "./tinyasr";

const send = (message: FromWorker) => postMessage(message);
const PIECE = 0.2 * RATE;

let asr: TinyAsr | null = null;
let waiting: Float32Array[] = [];
let count = 0;
let heardMs = 0;
let workMs = 0;

async function download(url: string, onProgress?: (loaded: number, total: number) => void) {
  const response = await fetch(url);
  const type = response.headers.get("content-type") ?? "";
  // Some servers answer a missing file with a page.
  if (!response.ok || !response.body || type.includes("html")) {
    throw new Error("The voice recognition files could not be downloaded.");
  }
  const total = Number(response.headers.get("content-length")) || 0;
  let loaded = 0;
  const reader = response.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts);
    parts.push(value);
    loaded += value.length;
    onProgress?.(loaded, total);
  }
}

const unzip = async (blob: Blob) =>
  new Uint8Array(
    await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),
  );

async function compile(base: string): Promise<[WebAssembly.Module, string]> {
  for (const build of ["tinyasr-relaxed", "tinyasr"]) {
    const bytes = await (await download(`${base}${build}.wasm`)).arrayBuffer();
    // The faster build uses instructions that not every browser has.
    if (WebAssembly.validate(bytes)) return [await WebAssembly.compile(bytes), build];
  }
  throw new Error("This browser is too old for voice recognition.");
}

async function load(base: string) {
  const started = performance.now();
  const [[module, build], model, vad] = await Promise.all([
    compile(base),
    download(`${base}ar.bin`, (loaded, total) => send({ type: "progress", loaded, total })).then(unzip),
    download(`${base}vad.bin`).then(unzip),
  ]);
  asr = new TinyAsr(module, model, vad);
  send({ type: "ready", seconds: (performance.now() - started) / 1000, build });
}

function recognize(all: boolean) {
  if (!asr || (!all && count < PIECE) || !count) return;
  const pcm = new Float32Array(count);
  let at = 0;
  for (const part of waiting) {
    pcm.set(part, at);
    at += part.length;
  }
  waiting = [];
  count = 0;
  const started = performance.now();
  const words = asr.push(pcm);
  workMs += performance.now() - started;
  heardMs += (pcm.length / RATE) * 1000;
  send({ type: "words", words, heardMs, workMs });
}

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === "load") await load(data.base);
    else if (data.type === "start") {
      waiting = [];
      count = heardMs = workMs = 0;
      asr!.start();
    } else if (data.type === "sound") {
      waiting.push(data.pcm);
      count += data.pcm.length;
      recognize(false);
    } else {
      recognize(true);
      send({ type: "done", words: asr!.finish() });
    }
  } catch (e) {
    send({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
