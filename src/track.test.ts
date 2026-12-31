import { expect, test } from "vitest";
import { tidy } from "./session";
import { buildTrack, clipUrl, knock, levelGain, SAMPLE_RATE, type Part } from "./track";

const second = () => new Int16Array(SAMPLE_RATE).fill(1000);
const part = (ayah: number, pass: number): Part => ({
  step: { end: 2, pass, ayah, rep: 1 },
  abdulBasit: second(),
  husary: second(),
});
const settings = tidy({ surah: 112, first: 1, count: 2, repeats: 3 });

test("clip addresses", () => {
  expect(clipUrl("husary", 2, 5)).toBe(
    "https://everyayah.com/data/Husary_Muallim_128kbps/002005.mp3",
  );
});

test("the fade is in the samples", () => {
  const { wav, segments } = buildTrack([part(1, 2), part(2, 2)], settings);
  const samples = new Int16Array(wav, 44);
  expect(segments.map((s) => s.start)).toEqual([0, 1.5, 2.5, 4]);
  expect(segments.map((s) => samples[Math.round((s.start + 0.5) * SAMPLE_RATE)])).toEqual([
    1000, 500, 1000, 500,
  ]);
  expect(samples.length).toBe(5 * SAMPLE_RATE);
});

test("a silent turn is a little longer than the ayah", () => {
  const { wav, segments } = buildTrack([part(1, 1)], { ...settings, silentTurn: true });
  expect(segments[2]).toMatchObject({ kind: "turn", start: 2.5 });
  const samples = new Int16Array(wav, 44);
  expect(samples.length / SAMPLE_RATE).toBeCloseTo(2.5 + 2.8);
  const turn = samples.subarray(2.5 * SAMPLE_RATE);
  expect(turn.subarray(0, knock().length)).toEqual(knock());
  expect(turn.subarray(knock().length).every((x) => x === 0)).toBe(true);
});

test("levelling ignores pauses and never clips", () => {
  const speech = new Float32Array(SAMPLE_RATE * 2).fill(0.05, 0, SAMPLE_RATE);
  expect(levelGain(speech)).toBeCloseTo(2);
  expect(levelGain(new Float32Array(SAMPLE_RATE))).toBe(1);
  speech[10] = 0.9;
  expect(levelGain(speech) * 0.9).toBeLessThan(0.99);
});

test("on the silent last pass there is one knock, where Al-Husary would begin", () => {
  const last = { ...part(1, 3) };
  const { wav, segments } = buildTrack([last], { ...settings, silentTurn: true });
  const samples = new Int16Array(wav, 44);
  const from = (i: number) => samples.subarray(segments[i].start * SAMPLE_RATE);
  expect(from(1).subarray(0, knock().length)).toEqual(knock());
  expect(from(2).every((x) => x === 0)).toBe(true);
  expect(Math.max(...knock())).toBeLessThan(20000);
});
