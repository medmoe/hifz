// Joins recitations into one continuous WAV track. Playing one long track is
// what keeps the sound going on a locked iPhone. The Al-Husary fade is written
// into the samples because iPhone web pages cannot change the volume of an
// audio element.
import { husaryGain, type Settings, type Step, type Voice } from "./session";

export const SAMPLE_RATE = 32000;

const FOLDERS: Record<Voice, string> = {
  abdul_basit: "Abdul_Basit_Murattal_192kbps",
  husary: "Husary_Muallim_128kbps",
};

// Abdul Basit's files stop right at the last word; the Muallim files already
// end with a long pause.
const PAUSE: Record<Voice, number> = { abdul_basit: Math.round(0.5 * SAMPLE_RATE), husary: 0 };

// How long a turn to recite alone is, compared with the recording. About half
// of a Muallim file is silence.
const TURN: Record<Voice, number> = { abdul_basit: 1.2, husary: 0.6 };

export interface Part {
  step: Step;
  recitations: { voice: Voice; samples: Int16Array }[]; // in the order they are heard
}

export interface Segment {
  step: Step;
  kind: Voice | "turn"; // "turn" is the silence to recite alone
  gain: number;
  start: number; // seconds from the start of the track
}

export interface Track {
  wav: ArrayBuffer;
  segments: Segment[];
  passes: number;
}

export function clipUrl(voice: Voice, surah: number, ayah: number): string {
  const pad = (n: number) => String(n).padStart(3, "0");
  return `https://everyayah.com/data/${FOLDERS[voice]}/${pad(surah)}${pad(ayah)}.mp3`;
}

/** A little longer than the first reciter takes, after the knock. */
const turnLength = ({ recitations: [{ voice, samples }] }: Part) =>
  Math.round(samples.length * TURN[voice]) + (1 + KNOCK_SECONDS) * SAMPLE_RATE;

const KNOCK_SECONDS = 0.6;

/** Two soft knocks on wood: "your turn". */
export const knock = (): Int16Array => {
  const samples = new Int16Array(KNOCK_SECONDS * SAMPLE_RATE);
  for (const [start, strength] of [[0, 1], [0.24, 0.8]]) {
    const from = start * SAMPLE_RATE;
    for (let i = 0; from + i < samples.length; i++) {
      const t = i / SAMPLE_RATE;
      const attack = Math.min(1, t / 0.002);
      const body = Math.sin(2 * Math.PI * 330 * t) * Math.exp(-t * 38);
      const top = 0.5 * Math.sin(2 * Math.PI * 870 * t) * Math.exp(-t * 75);
      samples[from + i] += (body + top) * attack * strength * 13000;
    }
  }
  return samples;
};

export function partLength(part: Part, settings: Settings): number {
  const turn = settings.silentTurn ? turnLength(part) : 0;
  return part.recitations.reduce((sum, r) => sum + r.samples.length + PAUSE[r.voice], turn);
}

export function buildTrack(parts: Part[], settings: Settings): Track {
  const length = parts.reduce((sum, part) => sum + partLength(part, settings), 0);
  const wav = new ArrayBuffer(44 + length * 2);
  writeWavHeader(new DataView(wav), length);
  // WAV is little-endian, as is every device this runs on.
  const out = new Int16Array(wav, 44);
  const segments: Segment[] = [];
  const signal = knock();
  let at = 0;
  for (const part of parts) {
    const { step, recitations } = part;
    let gain = 1;
    for (const { voice, samples } of recitations) {
      const fades = voice === "husary" && recitations.length > 1;
      gain = fades ? husaryGain(step.pass, settings.repeats) : 1;
      segments.push({ step, kind: voice, gain, start: at / SAMPLE_RATE });
      for (let i = 0; i < samples.length; i++) out[at + i] = samples[i] * gain;
      if (!gain) out.set(signal.subarray(0, samples.length), at);
      at += samples.length + PAUSE[voice];
    }

    if (settings.silentTurn) {
      segments.push({ step, kind: "turn", gain: 0, start: at / SAMPLE_RATE });
      if (gain) out.set(signal, at); // otherwise the turn has already begun
      at += turnLength(part);
    }
  }
  return { wav, segments, passes: settings.repeats };
}

/** A moment of silence, played during a tap so the browser allows later sound. */
export function silentWav(): ArrayBuffer {
  return toWav(new Int16Array(SAMPLE_RATE / 10));
}

export function toWav(samples: Int16Array): ArrayBuffer {
  const wav = new ArrayBuffer(44 + samples.length * 2);
  writeWavHeader(new DataView(wav), samples.length);
  new Int16Array(wav, 44).set(samples);
  return wav;
}

export async function decode(mp3: ArrayBuffer): Promise<Int16Array> {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const buffer = await context.decodeAudioData(mp3);
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / buffer.numberOfChannels;
  }
  const gain = levelGain(mono);
  const samples = new Int16Array(mono.length);
  for (let i = 0; i < mono.length; i++) {
    samples[i] = Math.max(-1, Math.min(1, mono[i] * gain)) * 32767;
  }
  return samples;
}

/** Brings a recording to a common loudness, so neither voice stands out.
 * Pauses are left out of the measurement: the Muallim files are half silence. */
export function levelGain(samples: Float32Array): number {
  const TARGET = 0.1;
  const BLOCK = SAMPLE_RATE / 10;
  let energy = 0;
  let blocks = 0;
  let peak = 0;
  for (let start = 0; start + BLOCK <= samples.length; start += BLOCK) {
    let sum = 0;
    for (let i = start; i < start + BLOCK; i++) {
      sum += samples[i] ** 2;
      peak = Math.max(peak, Math.abs(samples[i]));
    }
    if (sum / BLOCK > 0.0001) {
      energy += sum / BLOCK;
      blocks++;
    }
  }
  if (!blocks) return 1;
  const wanted = TARGET / Math.sqrt(energy / blocks);
  return Math.min(2, Math.max(0.4, wanted), 0.98 / peak);
}

function writeWavHeader(view: DataView, sampleCount: number) {
  const text = (at: number, s: string) =>
    [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + sampleCount * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // format block size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true); // bytes per sample
  view.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  view.setUint32(40, sampleCount * 2, true);
}
