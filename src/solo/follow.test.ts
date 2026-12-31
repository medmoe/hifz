import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseText, splitBasmala } from "../quran";
import { isWord } from "../timings";
import { follow, sameWord } from "./follow";

const text = parseText(readFileSync("public/quran-uthmani.txt", "utf8"));
const words = (surah: number, ayah: number) =>
  splitBasmala(surah, ayah, text.get(`${surah}:${ayah}`)!)[1].split(" ").filter(isWord);
const marks = (surah: number, ayah: number, heard: string) =>
  follow(words(surah, ayah), heard.split(" ").filter(Boolean))
    .map((s) => ({ heard: "+", missed: "x", waiting: "." })[s])
    .join("");

test("Uthmani and everyday spelling are the same word", () => {
  for (const [uthmani, everyday] of [
    ["ٱلرَّحْمَـٰنِ", "الرحمن"],
    ["ٱلصَّلَوٰةَ", "الصلاة"],
    ["مُوسَىٰ", "موسى"],
    ["ءَامَنُوا۟", "آمنوا"],
    ["مِهَـٰدًا", "مهادا؟"],
    ["لَّهُۥ", "له"],
    ["عَمَّ", "عما"], // short for عن ما, and heard in full
  ]) {
    expect([uthmani, sameWord(uthmani, everyday)]).toEqual([uthmani, true]);
  }
});

test("similar words are not confused", () => {
  for (const [expected, heard] of [
    ["قُلْ", "قال"],
    ["لَا", "إلا"],
    ["يُولَدْ", "يلد"],
    ["هُوَ", "له"],
    ["لَمْ", "ولم"],
  ]) {
    expect([expected, heard, sameWord(expected, heard)]).toEqual([expected, heard, false]);
  }
});

test("a complete ayah is heard completely", () => {
  expect(marks(112, 1, "قل هو الله أحد")).toBe("++++");
  expect(marks(36, 12, "إنا نحن نحيي الموتى ونكتب ما قدموا وآثارهم وكل شيء أحصيناه في إمام مبين.")).toBe("++++++++++++++".slice(0, words(36, 12).length));
});

test("while reciting, later words are still waiting", () => {
  expect(marks(112, 4, "ولم يكن")).toBe("++...");
  expect(marks(112, 4, "")).toBe(".....");
});

test("a skipped word is missed, but only once the reciter is past it", () => {
  expect(marks(112, 3, "لم يلد يولد")).toBe("++x+");
  expect(marks(78, 6, "ألم نجعل مهادا")).toBe("++x+");
  expect(marks(112, 4, "ولم يكن له")).toBe("+++..");
});

test("a wrong word is missed", () => {
  expect(marks(112, 1, "قل هو الرحمن أحد")).toBe("++x+");
});

test("repeating or starting again is not a mistake", () => {
  expect(marks(112, 1, "قل هو قل هو الله أحد")).toBe("++++");
  expect(marks(114, 4, "من شر الوسواس الخناس من شر الوسواس الخناس")).toBe("++++");
});

test("a missed word can be repaired by going back", () => {
  expect(marks(112, 3, "لم يلد يولد لم يلد ولم يولد")).toBe("++++");
});

test("one stray word does not jump ahead", () => {
  expect(marks(2, 255, "الأرض")).toBe(".".repeat(words(2, 255).length));
});

test("words written together in the Quran may be heard apart", () => {
  expect(marks(109, 1, "قل يا أيها الكافرون")).toBe("+++");
});

test("opening letters are recognized by their names", () => {
  expect(marks(2, 1, "ألف لام ميم")).toBe("+");
  expect(marks(2, 1, "الم")).toBe("+");
  expect(marks(20, 1, "طه")).toBe("+");
});

test("opening letters count when only some of them were understood", () => {
  // What the recognizer really made of Alafasy's 2:1 and Ghamadi's 19:1.
  expect(marks(2, 1, "ألف.")).toBe("+");
  expect(marks(19, 1, "يا عين.")).toBe("+");
  expect(marks(2, 1, "ذلك")).toBe(".");
});
