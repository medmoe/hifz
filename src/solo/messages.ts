export type ToWorker =
  | { type: "load"; base: string }
  | { type: "start" }
  | { type: "sound"; pcm: Float32Array } // 16 kHz
  | { type: "finish" };

export type FromWorker =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready"; seconds: number; build: string }
  | { type: "words"; words: string[]; heardMs: number; workMs: number }
  | { type: "done"; words: string[] }
  | { type: "error"; message: string };
