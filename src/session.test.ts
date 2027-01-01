import { expect, test } from "vitest";
import { ayatAhead } from "./player";
import { firstStep, husaryGain, neighbour, nextStep, previousStep, stepForAyah, tidy, voicesOf, type Settings, type Step } from "./session";

const make = (part: Partial<Settings>) => tidy({ surah: 2, first: 1, count: 2, repeats: 2, ...part, each: part.each ?? 1 });

function run(s: Settings): Step[] {
  const steps: Step[] = [];
  for (let step: Step | null = firstStep(s); step; step = nextStep(s, step)) steps.push(step);
  return steps;
}
const ayat = (s: Settings) => run(s).map((step) => step.ayah).join(" ");

test("orders of a session", () => {
  expect(ayat(make({ first: 5 }))).toBe("5 6 5 6");
  expect(ayat(make({ each: 2 }))).toBe("1 1 2 2 1 1 2 2");
  expect(ayat(make({ count: 3, cumulative: true }))).toBe("1 1 1 2 1 2 1 2 3 1 2 3");
});

test("going back retraces the same steps", () => {
  const s = make({ count: 3, each: 2, cumulative: true });
  const steps = run(s);
  const back: Step[] = [];
  for (let step: Step | null = steps.at(-1)!; step; step = previousStep(s, step)) back.push(step);
  expect(back.reverse()).toEqual(steps);
});

test("Al-Husary fades to silence on the last pass", () => {
  expect([1, 2, 3, 4, 5].map((p) => husaryGain(p, 5))).toEqual([1, 0.75, 0.5, 0.25, 0]);
  expect(husaryGain(1, 1)).toBe(1);
});

test("settings stay within the surah", () => {
  expect(tidy({ surah: 112, first: 3, count: 9 })).toMatchObject({ first: 3, count: 2 });
  expect(tidy({ surah: 999, first: -4, repeats: NaN })).toMatchObject({ surah: 114, first: 1, repeats: 10 });
});

test("downloads ahead stay in the range and wrap around", () => {
  const s = make({ first: 3, count: 4 });
  expect(ayatAhead(s, { end: 6, pass: 1, ayah: 5, rep: 1 })).toEqual([5, 6, 3, 4]);
  expect(ayatAhead(make({ count: 286 }), firstStep(make({ count: 286 })))).toHaveLength(20);
});

test("moving to another ayah skips repetitions and keeps the pass", () => {
  const s = make({ count: 3, each: 4 });
  const at = { end: 3, pass: 2, ayah: 2, rep: 3 };
  expect(neighbour(s, at, -1)).toEqual({ end: 3, pass: 2, ayah: 1, rep: 1 });
  expect(neighbour(s, at, 1)).toEqual({ end: 3, pass: 2, ayah: 3, rep: 1 });
  expect(stepForAyah(1, at)).toEqual({ end: 3, pass: 2, ayah: 1, rep: 1 });
  expect(neighbour(s, firstStep(s), -1)).toBeNull();
  const growing = make({ count: 3, cumulative: true });
  expect(stepForAyah(3, firstStep(growing))).toEqual({ end: 3, pass: 1, ayah: 3, rep: 1 });
});

test("without a chosen number of ayat, the session goes to the end of the surah", () => {
  expect(tidy({ surah: 2 })).toMatchObject({ first: 1, count: 286 });
  expect(tidy({ surah: 2, first: 280 })).toMatchObject({ first: 280, count: 7 });
});

test("one reciter can be chosen, and older or damaged settings mean both", () => {
  expect(voicesOf(tidy({ reciter: "husary" }))).toEqual(["husary"]);
  expect(voicesOf(tidy({ reciter: "abdul_basit" }))).toEqual(["abdul_basit"]);
  expect(voicesOf(tidy({}))).toEqual(["abdul_basit", "husary"]);
  expect(tidy({ reciter: "someone" as never }).reciter).toBe("both");
});
