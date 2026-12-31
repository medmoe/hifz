import { expect, test } from "vitest";
import { buildTrack, clipUrl, husaryGain, SAMPLE_RATE, type Clip } from "./track";

const clip = (ayah: number, voice: Clip["voice"]): Clip => ({
  ayah,
  voice,
  samples: new Float32Array(SAMPLE_RATE).fill(0.5),
});
const clips = [clip(1, "abdul_basit"), clip(1, "husary")];

test("Al-Husary fades to silence on the last pass", () => {
  expect([1, 2, 3, 4, 5].map((p) => husaryGain(p, 5))).toEqual([1, 0.75, 0.5, 0.25, 0]);
  expect(husaryGain(1, 1)).toBe(1);
});

test("clip addresses", () => {
  expect(clipUrl("husary", 2, 5)).toBe(
    "https://everyayah.com/data/Husary_Muallim_128kbps/002005.mp3",
  );
});

test("a session track has the fade in its samples and matching segments", () => {
  const { wav, segments, duration } = buildTrack(clips, [1, 2, 3], 3);
  expect(duration).toBeCloseTo(7.5);
  expect(wav.byteLength).toBe(44 + 7.5 * SAMPLE_RATE * 2);
  expect(segments.map((s) => s.start)).toEqual([0, 1.5, 2.5, 4, 5, 6.5]);
  const samples = new Int16Array(wav, 44);
  const middle = segments.map((s) => samples[Math.round((s.start + 0.5) * SAMPLE_RATE)]);
  expect(middle).toEqual([16383, 16383, 16383, 8191, 16383, 0]);
});

test("a single-pass track keeps its place in the fade", () => {
  const { segments, duration } = buildTrack(clips, [2], 3);
  expect(duration).toBeCloseTo(2.5);
  expect(segments[1]).toMatchObject({ pass: 2, gain: 0.5 });
});
