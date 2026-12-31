import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import { COLLECTIONS, gemScale, litFacets, paintGem } from "./gems";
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
  const all = COLLECTIONS.flatMap((c) => c.surahs).sort((a, b) => a - b);
  expect(all).toEqual(SURAHS.map((_, i) => i + 1));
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
