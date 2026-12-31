import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { buildTiles, layout } from "./mosaic";
import { parseText, splitBasmala } from "./quran";
import { SURAHS } from "./surahs";

const file = readFileSync("public/quran-uthmani.txt", "utf8");
const text = parseText(file);

test("the Tanzil file is unaltered", () => {
  expect(createHash("sha256").update(file).digest("hex")).toBe("6933e133dd56db778c801bf738848454e43648105a151e8d84d86a7cae39ec5f");
});

test("every ayah of every surah has text and a tile", () => {
  expect(SURAHS.reduce((sum, s) => sum + s.ayat, 0)).toBe(6236);
  expect(text.size).toBe(6236);
  SURAHS.forEach(({ ayat }, i) => {
    expect(text.has(`${i + 1}:${ayat}`)).toBe(true);
    const [perRing, rings, left] = layout(ayat);
    expect(perRing * rings + left).toBe(ayat);
    expect(buildTiles(ayat).tiles).toHaveLength(ayat);
  });
});

test("the basmala is separated only where it precedes the ayah", () => {
  for (let surah = 1; surah <= 114; surah++) {
    const whole = text.get(`${surah}:1`)!;
    const [basmala, rest] = splitBasmala(surah, 1, whole);
    expect(rest.length).toBeGreaterThan(0);
    if (surah === 1 || surah === 9) expect(rest).toBe(whole);
    else {
      expect(`${basmala} ${rest}`).toBe(whole);
      expect(basmala.split(" ")[3]).toBe(text.get("1:1")!.split(" ")[3]);
    }
  }
});
