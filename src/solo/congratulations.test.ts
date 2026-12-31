import { expect, test } from "vitest";
import { SAMPLE_RATE } from "../track";
import { CONGRATULATIONS_SECONDS, melody } from "./congratulations";

test("the melody is audible, not too loud, and fades out before the dashboard opens", () => {
  const samples = melody();
  expect(samples.length / SAMPLE_RATE).toBe(CONGRATULATIONS_SECONDS);
  const peak = (from: number, to: number) =>
    samples.subarray(from * SAMPLE_RATE, to * SAMPLE_RATE).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  expect(peak(0, 1)).toBeGreaterThan(3000);
  expect(peak(0, CONGRATULATIONS_SECONDS)).toBeLessThan(20000);
  expect(peak(CONGRATULATIONS_SECONDS - 0.05, CONGRATULATIONS_SECONDS)).toBeLessThan(200);
});
