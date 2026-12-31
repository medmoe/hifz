import { expect, test } from "vitest";
import { Resampler } from "./resample";

const sine = (hz: number, rate: number, seconds: number) =>
  Float32Array.from({ length: rate * seconds }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));

function run(input: Float32Array, rate: number, block: number): number[] {
  const resampler = new Resampler(rate, 16000);
  const out: number[] = [];
  for (let i = 0; i < input.length; i += block) out.push(...resampler.push(input.subarray(i, i + block)));
  return out;
}

test.each([48000, 44100, 16000])("a voice at %i Hz keeps its pitch, length and loudness", (rate) => {
  const out = run(sine(300, rate, 1), rate, 128);
  expect(Math.abs(out.length - 16000)).toBeLessThan(3);
  let crossings = 0;
  for (let i = 1; i < out.length; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++;
  expect(Math.abs(crossings - 300)).toBeLessThan(3);
  expect(Math.max(...out)).toBeGreaterThan(0.95);
});

test("the size of the blocks makes no difference", () => {
  const input = sine(200, 44100, 0.5);
  const [a, b] = [run(input, 44100, 128), run(input, 44100, 1000)];
  expect(a.length).toBe(b.length);
  a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 5));
});

test("sounds too high for 16 kHz are damped, not folded into the voice", () => {
  expect(Math.max(...run(sine(15000, 48000, 0.2), 48000, 128).slice(20))).toBeLessThan(0.35);
});
