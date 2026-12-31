// A short melody of soft bells for someone who recited a whole surah. Computed
// here, so there is no recording to license or download.
import { SAMPLE_RATE, silentWav, toWav } from "../track";

export const CONGRATULATIONS_SECONDS = 5;
const FADE = 0.5;

// Start in seconds and pitch in Hz: rising steps, then a chord that rings out.
const NOTES = [
  [0, 523.25],
  [0.22, 659.25],
  [0.44, 783.99],
  [0.66, 1046.5],
  [1.1, 880],
  [1.32, 1046.5],
  [1.76, 523.25],
  [1.8, 783.99],
  [1.84, 1046.5],
  [1.88, 1318.5],
];

export function melody(): Int16Array {
  const samples = new Float32Array(CONGRATULATIONS_SECONDS * SAMPLE_RATE);
  for (const [start, pitch] of NOTES) {
    const from = Math.round(start * SAMPLE_RATE);
    for (let i = 0; from + i < samples.length; i++) {
      const t = i / SAMPLE_RATE;
      const wave = (multiple: number, decay: number) =>
        Math.sin(2 * Math.PI * pitch * multiple * t) * Math.exp(-t * decay);
      const bell = wave(1, 1.8) + 0.35 * wave(2, 3) + 0.12 * wave(3, 6);
      samples[from + i] += bell * Math.min(1, t / 0.004);
    }
  }
  const peak = samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  return Int16Array.from(samples, (x, i) => {
    const left = (samples.length - i) / SAMPLE_RATE;
    return (x / peak) * Math.min(1, left / FADE) * 15000;
  });
}

let audio: HTMLAudioElement | null = null;
const address = (wav: ArrayBuffer) => URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
let addresses: { silence: string; melody: string } | null = null;

function play(which: "silence" | "melody", onEnd: (() => void) | null = null) {
  audio ??= new Audio();
  addresses ??= { silence: address(silentWav()), melody: address(toWav(melody())) };
  audio.onended = onEnd;
  audio.src = addresses[which];
  // Without sound there is still the celebration on the screen.
  audio.play().catch(() => {});
}

export const congratulations = {
  /** Call from a tap: phones only allow later sound from an element that has
   * already played during one. */
  unlock: () => play("silence"),
  play: (onEnd: () => void) => play("melody", onEnd),
  stop: () => audio?.pause(),
};
