// Joins the ayat of a pass, in both voices, into one continuous WAV track.
// The Al-Husary fade is written into the samples because iPhone web pages
// cannot change the volume of an audio element.

export const SAMPLE_RATE = 44100;

export type Voice = "abdul_basit" | "husary";

const FOLDERS: Record<Voice, string> = {
  abdul_basit: "Abdul_Basit_Murattal_192kbps",
  husary: "Husary_Muallim_128kbps",
};

// Abdul Basit's files stop right at the last word; the Muallim files already
// end with a long pause.
const PAUSE_AFTER: Record<Voice, number> = { abdul_basit: 0.5, husary: 0 };

export interface Clip {
  ayah: number;
  voice: Voice;
  samples: Float32Array;
}

export interface Segment {
  ayah: number;
  voice: Voice;
  pass: number;
  gain: number;
  start: number; // seconds from the start of the track
}

export interface Track {
  wav: ArrayBuffer;
  segments: Segment[];
  duration: number; // seconds
}

/** Full volume on the first pass, silent on the last. A single pass is audible. */
export function husaryGain(pass: number, passes: number): number {
  return passes < 2 ? 1 : (passes - pass) / (passes - 1);
}

export function clipUrl(voice: Voice, surah: number, ayah: number): string {
  const pad = (n: number) => String(n).padStart(3, "0");
  return `https://everyayah.com/data/${FOLDERS[voice]}/${pad(surah)}${pad(ayah)}.mp3`;
}

/** The clips of one pass in playing order. */
export async function loadClips(surah: number, first: number, last: number): Promise<Clip[]> {
  // An offline context can decode before the user has tapped anything.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const wanted: { ayah: number; voice: Voice }[] = [];
  for (let ayah = first; ayah <= last; ayah++) {
    wanted.push({ ayah, voice: "abdul_basit" }, { ayah, voice: "husary" });
  }
  return Promise.all(
    wanted.map(async ({ ayah, voice }) => {
      const response = await fetch(clipUrl(voice, surah, ayah));
      if (!response.ok) throw new Error(`Ayah ${ayah}: download failed (${response.status})`);
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      return { ayah, voice, samples: toMono(decoded) };
    }),
  );
}

function toMono(buffer: AudioBuffer): Float32Array {
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / buffer.numberOfChannels;
  }
  return mono;
}

/** One continuous track holding the given passes, out of `total` in the session. */
export function buildTrack(clips: Clip[], passes: number[], total: number): Track {
  const pauseLength = (voice: Voice) => Math.round(PAUSE_AFTER[voice] * SAMPLE_RATE);
  const passLength = clips.reduce((n, c) => n + c.samples.length + pauseLength(c.voice), 0);
  const length = passLength * passes.length;

  const wav = new ArrayBuffer(44 + length * 2);
  writeWavHeader(new DataView(wav), length);
  // WAV is little-endian, as is every device this runs on.
  const out = new Int16Array(wav, 44);

  const segments: Segment[] = [];
  let at = 0;
  for (const pass of passes) {
    for (const { ayah, voice, samples } of clips) {
      const gain = voice === "husary" ? husaryGain(pass, total) : 1;
      segments.push({ ayah, voice, pass, gain, start: at / SAMPLE_RATE });
      for (let i = 0; i < samples.length; i++) {
        out[at + i] = Math.max(-1, Math.min(1, samples[i] * gain)) * 32767;
      }
      at += samples.length + pauseLength(voice);
    }
  }
  return { wav, segments, duration: length / SAMPLE_RATE };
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
