import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import { cutOf, gemScale, grandeur, JUZ, litFacets, paintGem } from "./gems";
import type { Point } from "./mosaic";
import { addProfile, currentPerson, loadProfiles, progressKey, removeProfile } from "./profiles";
import { parseText, splitBasmala } from "./quran";
import { SURAHS } from "./surahs";
import { isWord, wordsAt, type Timings } from "./timings";

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
});

test("every surah is in the treasure once", () => {
  const all = JUZ.flatMap((j) => j.surahs).sort((a, b) => a - b);
  expect(all).toEqual(SURAHS.map((_, i) => i + 1));
});

test("gems are grouped by the juz in which the surah begins, the last juz first", () => {
  expect(JUZ[0]).toMatchObject({ title: "Juz 30 (Amma)", surahs: { 0: 114, 36: 78, length: 37 } });
  expect(JUZ[1]).toMatchObject({ title: "Juz 29 (Tabarak)", surahs: { 0: 77, 10: 67, length: 11 } });
  const surahsOf = (title: string) => JUZ.find((j) => j.title === title)?.surahs;
  expect(surahsOf("Juz 26")).toEqual([51, 50, 49, 48, 47, 46]);
  expect(surahsOf("Juz 22")).toEqual([36, 35, 34]);
  expect(surahsOf("Juz 14")).toEqual([16, 15]);
  // No surah begins in juz 2 or 5: Al-Baqara and An-Nisaa go on through them.
  expect(surahsOf("Juz 4-5")).toEqual([4]);
  expect(JUZ.at(-1)).toEqual({ title: "Juz 1-2", surahs: [2, 1] });
});

/** How far the outline is from the centre, all the way round. */
function silhouette(outline: Point[]): number[] {
  return Array.from({ length: 180 }, (_, k) => {
    const [dx, dy] = [Math.sin((k * Math.PI) / 90), -Math.cos((k * Math.PI) / 90)];
    let far = 0;
    outline.forEach(([ax, ay], i) => {
      const [bx, by] = outline[(i + 1) % outline.length];
      const [ex, ey] = [bx - ax, by - ay];
      const across = dx * ey - dy * ex;
      if (Math.abs(across) < 1e-9) return;
      const along = (ax * ey - ay * ex) / across;
      const on = (ax * dy - ay * dx) / across;
      if (along > 0 && on >= -1e-6 && on <= 1 + 1e-6) far = Math.max(far, along);
    });
    return far;
  });
}

test("every surah has a gem shape of its own", () => {
  const shapes = SURAHS.map((_, i) => silhouette(cutOf(i + 1).outline));
  const alike: string[] = [];
  shapes.forEach((a, i) => {
    expect(Math.min(...a), `surah ${i + 1} has a gap`).toBeGreaterThan(0.2);
    expect(Math.max(...a), `surah ${i + 1} is too big`).toBeLessThan(1.05);
    for (let j = 0; j < i; j++) {
      const difference = Math.max(...a.map((r, k) => Math.abs(r - shapes[j][k])));
      if (difference < 0.08) alike.push(`${j + 1} and ${i + 1}`);
    }
  });
  expect(alike).toEqual([]);
});

test("the more ayat a surah has, the richer its gem", () => {
  const byLength = SURAHS.map((s, i) => ({ surah: i + 1, ayat: s.ayat })).sort((a, b) => a.ayat - b.ayat);
  const average = (part: typeof byLength) =>
    part.reduce((sum, { surah }) => sum + paintGem(surah, 0, 0).length, 0) / part.length;
  const [short, middle, long, longest] = [0, 38, 76, 104].map((from, i) =>
    average(byLength.slice(from, [38, 76, 104, 114][i])),
  );
  expect(middle).toBeGreaterThan(short * 1.3);
  expect(long).toBeGreaterThan(middle * 1.3);
  expect(longest).toBeGreaterThan(long * 1.2);
  byLength.forEach(({ surah }, i) => {
    if (i) expect(grandeur(surah)).toBeGreaterThanOrEqual(grandeur(byLength[i - 1].surah));
  });
  expect([grandeur(108), grandeur(2)]).toEqual([0, 3]);
});

test("a gem shows the first ayah, and is full only when complete", () => {
  expect([0, 1, 143, 285, 286].map((n) => litFacets(32, n, 286))).toEqual([0, 1, 16, 31, 32]);
  expect(gemScale(108)).toBeCloseTo(0.6);
  expect(gemScale(2)).toBeCloseTo(1);
  expect(paintGem(112, 4, 0)).not.toEqual(paintGem(112, 4, 1)); // dust shows
});

test("progress from before profiles goes to the first person", () => {
  localStorage.setItem("hifz.progress", '{"112:1":{"memorized":true}}');
  const profiles = loadProfiles();
  const { list } = profiles;
  const current = currentPerson(profiles)!;
  expect(list).toHaveLength(1);
  expect(localStorage.getItem(progressKey(current))).toContain("112:1");
  expect(localStorage.getItem("hifz.progress")).toBeNull();
  expect(loadProfiles()).toEqual(profiles);
});

test("people can be added and removed, but not the last one", () => {
  const one = loadProfiles();
  const two = addProfile(one, "Maryam", 3);
  expect(two.list.map((p) => p.name)).toEqual(["Me", "Maryam"]);
  const left = removeProfile(two, two.list[1].id);
  expect(left).toEqual(one);
  expect(removeProfile(left, left.list[0].id)).toBe(left);
});

test("finding the word being recited", () => {
  const ayah = [0, 1, 700, 1310, 1, 2, 1320, 2230, 2, 4, 5000, 6000];
  expect([0, 700, 1315, 2000, 3000, 5500, 9000].map((ms) => wordsAt(ayah, ms))).toEqual([
    null, [0, 1], [0, 1], [1, 2], null, [2, 4], null,
  ]);
});

test("word timings fit the words of the text", () => {
  const text = parseText(readFileSync("public/quran-uthmani.txt", "utf8"));
  let short = 0;
  SURAHS.forEach(({ ayat }, i) => {
    const surah = i + 1;
    const timings: Timings = JSON.parse(readFileSync(`public/timings/${surah}.json`, "utf8"));
    for (const voice of [timings.abdul_basit, timings.husary]) {
      expect(voice).toHaveLength(ayat);
      voice.forEach((flat, a) => {
        const body = splitBasmala(surah, a + 1, text.get(`${surah}:${a + 1}`)!)[1];
        const words = body.split(" ").filter(isWord).length;
        const top = Math.max(...flat.filter((_, k) => k % 4 === 1));
        if (top > words) throw new Error(`${surah}:${a + 1} times ${top} of ${words} words`);
        if (top < words) short++;
      });
    }
  });
  expect(short).toBeLessThan(20); // a few ayat are not fully timed in the source
});
