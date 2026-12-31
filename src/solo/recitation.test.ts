import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseText, splitBasmala } from "../quran";
import { isWord } from "../timings";
import { CERTAIN, Recitation, SETTLED } from "./recitation";

const text = parseText(readFileSync("public/quran-uthmani.txt", "utf8"));
const verses = (surah: number, first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => ({
    ayah: first + i,
    words: splitBasmala(surah, first + i, text.get(`${surah}:${first + i}`)!)[1]
      .split(" ")
      .filter(isWord),
  }));

const IKHLAS = ["قل هو الله أحد", "الله الصمد", "لم يلد ولم يولد", "ولم يكن له كفوا أحد"];

/** Recites like the recognizer reports it: all words so far, several times a second. */
function reciter(surah: number, first: number, last: number) {
  const recitation = new Recitation(verses(surah, first, last));
  recitation.start();
  let heard: string[] = [];
  const done: number[] = [];
  const hear = (times = 1) => {
    for (let i = 0; i < times; i++) done.push(...recitation.hear(heard));
  };
  return {
    recitation,
    done,
    say(words: string) {
      for (const word of words.split(" ")) {
        heard = [...heard, word];
        hear();
      }
    },
    revise(words: string) {
      heard = words.split(" ");
      hear();
    },
    pause: () => hear(SETTLED),
    longPause: () => hear(CERTAIN),
    stop: () => void done.push(...recitation.hear(heard, true)),
    restart(ayah?: number) {
      heard = [];
      recitation.start(ayah);
    },
    marks: (ayah: number) =>
      recitation
        .lines()
        .find((l) => l.ayah === ayah)!
        .states.map((s) => ({ heard: "+", missed: "x", waiting: "." })[s])
        .join(""),
    status: () => recitation.lines().map((l) => l.status),
  };
}

test("each ayah is done as the reciter goes, and the last one ends it", () => {
  const r = reciter(112, 1, 4);
  r.say(IKHLAS[0]);
  expect(r.done).toEqual([]); // the recognizer may still change its mind
  r.say(IKHLAS[1]);
  r.pause();
  expect(r.done).toEqual([1, 2]);
  expect(r.recitation.current).toBe(3);
  r.say(IKHLAS[2]);
  r.say(IKHLAS[3]);
  expect(r.recitation.current).not.toBeNull();
  r.pause();
  r.pause();
  expect(r.done).toEqual([1, 2, 3, 4]);
  expect(r.recitation.current).toBeNull();
});

test("words appear as they are heard, also those of the next ayah", () => {
  const r = reciter(112, 1, 4);
  r.say("قل هو");
  expect(r.marks(1)).toBe("++..");
  r.say("الله أحد الله");
  expect(r.marks(1)).toBe("++++");
  expect(r.marks(2)).toBe("+.");
});

test("an ayah with a missed word is not done, and later ones still count", () => {
  const r = reciter(112, 1, 4);
  r.say("قل هو أحد");
  r.longPause();
  expect(r.marks(1)).toBe("++x+");
  r.say(IKHLAS[1]);
  r.say(IKHLAS[2]);
  r.longPause();
  expect(r.done).toEqual([2, 3]);
  expect(r.status()).toEqual(["again", "done", "done", "waiting"]);
  expect(r.recitation.current).toBe(4);
});

test("a missed word is only pointed out once that is certain", () => {
  const r = reciter(112, 1, 1);
  r.say("قل هو أحد");
  expect(r.marks(1)).toBe("++.+");
  r.revise("قل هو الله أحد");
  r.pause();
  expect(r.done).toEqual([1]);
});

test("going back at once repairs a missed word", () => {
  const r = reciter(112, 1, 2);
  r.say("قل هو أحد");
  r.pause();
  r.say(IKHLAS[0]);
  r.pause();
  expect(r.done).toEqual([1]);
});

test("a skipped ayah has to be recited again", () => {
  const r = reciter(112, 1, 4);
  r.say(IKHLAS[0]);
  r.say(IKHLAS[2]);
  r.say(IKHLAS[3]);
  r.longPause();
  r.stop();
  expect(r.done).toEqual([1, 3, 4]);
  expect(r.status()[1]).toBe("again");
});

test("an ayah can be tried again while reciting, then it goes on after those done", () => {
  const r = reciter(112, 1, 4);
  r.say("قل هو أحد");
  r.say(IKHLAS[1]);
  r.longPause();
  r.recitation.goTo(1);
  expect(r.marks(1)).toBe("....");
  expect(r.recitation.current).toBe(1);
  r.say(IKHLAS[0]);
  r.pause();
  expect(r.done).toEqual([2, 1]);
  expect(r.recitation.current).toBe(3);
});

test("an ayah whose text was shown does not count until recited with it hidden", () => {
  const r = reciter(112, 1, 2);
  r.recitation.show();
  expect(r.recitation.lines()[0].shown).toBe(true);
  r.say(IKHLAS[0]);
  r.pause();
  expect(r.done).toEqual([]);
  expect(r.status()[0]).toBe("again");
  r.recitation.goTo(1);
  expect(r.recitation.lines()[0].shown).toBe(false);
  r.say(IKHLAS[0]);
  r.pause();
  expect(r.done).toEqual([1]);
});

test("stopping settles what was heard and stays at the unfinished ayah", () => {
  const r = reciter(112, 1, 4);
  r.say(IKHLAS[0]);
  r.say("الله");
  r.stop();
  expect(r.done).toEqual([1]);
  expect(r.recitation.current).toBe(2);
  expect(r.status()[1]).toBe("waiting");
  r.restart();
  expect(r.marks(1)).toBe("++++");
  expect(r.marks(2)).toBe("..");
  r.say(IKHLAS[1]);
  r.stop();
  expect(r.done).toEqual([1, 2]);
});

test("starting again hides text left over from an earlier attempt", () => {
  const r = reciter(112, 1, 2);
  r.say("قل هو أحد");
  r.say(IKHLAS[1]);
  r.stop();
  r.restart(1);
  expect(r.marks(1)).toBe("....");
  expect(r.recitation.current).toBe(1);
});

test("after everything is done, starting begins from the first ayah with all hidden", () => {
  const r = reciter(112, 1, 2);
  r.say(IKHLAS[0]);
  r.say(IKHLAS[1]);
  r.stop();
  expect(r.recitation.current).toBeNull();
  r.restart();
  expect(r.recitation.current).toBe(1);
  expect(r.marks(1) + r.marks(2)).toBe("......");
});

test("a later change in how earlier words were divided does no harm", () => {
  const r = reciter(109, 1, 2);
  r.say("قل يا أيها الكافرون");
  r.pause();
  expect(r.done).toEqual([1]);
  // One word fewer before the point that had been reached.
  r.revise("قل ياأيها الكافرون لا أعبد ما تعبدون");
  r.pause();
  expect(r.done).toEqual([1, 2]);
});

test("the basmala beforehand is not a mistake", () => {
  const r = reciter(112, 1, 1);
  r.say("بسم الله الرحمن الرحيم قل هو الله أحد");
  r.pause();
  expect(r.done).toEqual([1]);
});

test("ayat that repeat are counted one at a time", () => {
  const r = reciter(55, 12, 18);
  r.recitation.goTo(13);
  r.say("فبأي آلاء ربكما تكذبان");
  r.pause();
  r.pause();
  expect(r.done).toEqual([13]);
});

test("lines that did not change stay the same object, so the page redraws little", () => {
  const r = reciter(112, 1, 4);
  const before = r.recitation.lines();
  r.say("قل");
  const after = r.recitation.lines();
  expect(after[0]).not.toBe(before[0]);
  expect(after[3]).toBe(before[3]);
});

test("the longest ayat can be followed quickly", () => {
  const r = reciter(2, 281, 284);
  const heard = verses(2, 281, 282).flatMap((v) => v.words);
  const started = performance.now();
  for (let i = 1; i <= heard.length; i++) r.recitation.hear(heard.slice(0, i));
  expect((performance.now() - started) / heard.length).toBeLessThan(15);
  r.revise(heard.join(" "));
  r.pause();
  expect(r.recitation.current).toBe(283);
});

test("the recognizer may take five seconds to correct itself", () => {
  // What it really made of Abdul Basit's 112:3-4.
  const r = reciter(112, 3, 4);
  r.say("لم يلد ولم يول");
  r.say("ولم يكن له");
  for (let i = 0; i < 4; i++) r.pause();
  expect(r.marks(3)).not.toContain("x");
  expect(r.status()).toEqual(["waiting", "waiting"]);
  r.revise("لم يلد ولم يولد، ولم يكن له كفوا أحد.");
  r.pause();
  expect(r.done).toEqual([3, 4]);
});
