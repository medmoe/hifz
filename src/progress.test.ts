import { expect, test } from "vitest";
import { dueBySurah, fade, isDue, newest, withMemorized, withRecited, withReviewed } from "./progress";

const DAY = 86_400_000;
const start = withMemorized({}, "2:5", true, 0);

test("a tile starts to fade after 7 days, and never fades completely", () => {
  expect(fade(start["2:5"], 6.9 * DAY)).toBe(0);
  expect(fade(start["2:5"], 7 * DAY)).toBeGreaterThan(0.2);
  expect(fade(start["2:5"], 5000 * DAY)).toBeCloseTo(0.7);
});

test("reviews lengthen the interval 7, 14, 30, 30", () => {
  let p = start;
  let now = 0;
  const intervals = [p["2:5"].interval];
  for (let i = 0; i < 3; i++) {
    now += p["2:5"].interval * DAY;
    p = withReviewed(p, "2:5", now);
    expect(fade(p["2:5"], now)).toBe(0);
    intervals.push(p["2:5"].interval);
  }
  expect(intervals).toEqual([7, 14, 30, 30]);
  expect(withReviewed(p, "2:5", now)["2:5"].interval).toBe(30);
});

test("an early review does not lengthen the interval", () => {
  expect(withReviewed(start, "2:5", DAY)["2:5"]).toMatchObject({ interval: 7, reviewedAt: DAY });
});

test("undoing clears the tile and its review", () => {
  const undone = withMemorized(start, "2:5", false, DAY);
  expect(isDue(undone["2:5"], 100 * DAY)).toBe(false);
  expect(withReviewed(undone, "2:5", 100 * DAY)).toBe(undone);
});

test("due ayat are grouped by surah in order", () => {
  let p = withMemorized(start, "2:10", true, 0);
  p = withMemorized(p, "1:3", true, 0);
  p = withMemorized(p, "1:1", true, 5 * DAY);
  expect([...dueBySurah(p, 8 * DAY)]).toEqual([[1, [3]], [2, [5, 10]]]);
});

test("reciting from memory memorizes new ayat and reviews the others", () => {
  const p = withRecited(start, ["2:5", "2:6"], 8 * DAY);
  expect(p["2:5"]).toMatchObject({ memorized: true, reviewedAt: 8 * DAY, interval: 14 });
  expect(p["2:6"]).toMatchObject({ memorized: true, reviewedAt: 8 * DAY, interval: 7 });
});

test("reciting an ayah marked by mistake and undone memorizes it again", () => {
  const undone = withMemorized(start, "2:5", false, DAY);
  expect(withRecited(undone, ["2:5"], 2 * DAY)["2:5"].memorized).toBe(true);
});

test("the latest tap is the newest entry, even if the clock of this device is slow", () => {
  const ahead = { "2:5": { ...start["2:5"], updatedAt: 5 * DAY } }; // from another device
  expect(withMemorized(ahead, "2:5", false, DAY)["2:5"].updatedAt).toBeGreaterThan(5 * DAY);
  expect(withReviewed(ahead, "2:5", DAY)["2:5"].updatedAt).toBeGreaterThan(5 * DAY);
});

test("putting together two sets keeps the newest entry of each ayah", () => {
  const other = { ...withMemorized({}, "2:5", false, DAY), ...withMemorized({}, "2:6", true, 0) };
  expect(newest(start, other)["2:5"].memorized).toBe(false);
  expect(newest(other, start)["2:5"].memorized).toBe(false);
  expect(newest(start, other)["2:6"].memorized).toBe(true);
});
