// Microphone -> 16 kHz -> recognizer in a worker -> words.
import { text } from "../text";
import type { FromWorker, ToWorker } from "./messages";
import { Resampler } from "./resample";
import { RATE } from "./tinyasr";

export interface Heard {
  words: string[];
  speed: number; // seconds of sound handled per second of work
  delay: number; // seconds of sound still waiting to be handled
}

export interface Handlers {
  onProgress(part: number): void; // 0 to 1
  onReady(info: { seconds: number; build: string }): void;
  onWords(heard: Heard): void;
  onDone(words: string[]): void;
  onError(message: string): void;
}

export interface Listener {
  /** Call from a tap. Rejects if the microphone may not be used. */
  start(): Promise<void>;
  stop(): void;
  close(): void;
}

function explain(message: string): string {
  const { noVoiceFiles, oldBrowser } = text().errors;
  return { noVoiceFiles, oldBrowser }[message] ?? message;
}

export type CreateListener = (handlers: Handlers) => Listener;

export const createListener: CreateListener = (handlers) => {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const send = (message: ToWorker) => worker.postMessage(message);
  let context: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let sentMs = 0;

  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (data.type === "progress") handlers.onProgress(data.total ? data.loaded / data.total : 0);
    else if (data.type === "ready") handlers.onReady(data);
    else if (data.type === "done") handlers.onDone(data.words);
    else if (data.type === "error") handlers.onError(explain(data.message));
    else {
      const { words, heardMs, workMs } = data;
      handlers.onWords({ words, speed: heardMs / workMs, delay: (sentMs - heardMs) / 1000 });
    }
  };
  worker.onerror = () => handlers.onError(text().errors.recognitionStopped);
  send({ type: "load", base: new URL(`${import.meta.env.BASE_URL}asr/`, location.href).href });

  function release() {
    stream?.getTracks().forEach((track) => track.stop());
    void context?.close();
    stream = context = null;
  }

  return {
    async start() {
      release();
      // Made during the tap; iPhones keep it silent otherwise.
      const audio = (context = new AudioContext());
      try {
        // Missing on pages without a secure connection.
        if (!navigator.mediaDevices) throw new Error(text().errors.needsSecure);
        const microphone = (stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
        }));
        // Permission can take a while, and the page may have been left meanwhile.
        if (context !== audio) {
          microphone.getTracks().forEach((track) => track.stop());
          throw new Error(text().errors.recitationStopped);
        }
        await audio.audioWorklet.addModule(`${import.meta.env.BASE_URL}microphone-worklet.js`);
        await audio.resume();
        const resampler = new Resampler(audio.sampleRate, RATE);
        const node = new AudioWorkletNode(audio, "microphone", { numberOfOutputs: 0 });
        sentMs = 0;
        send({ type: "start" });
        node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
          if (context !== audio) return; // stopped meanwhile
          const pcm = resampler.push(data);
          sentMs += (pcm.length / RATE) * 1000;
          send({ type: "sound", pcm });
        };
        audio.createMediaStreamSource(microphone).connect(node);
      } catch (e) {
        release();
        throw e;
      }
    },
    stop() {
      release();
      send({ type: "finish" });
    },
    close() {
      release();
      worker.terminate();
    },
  };
};
