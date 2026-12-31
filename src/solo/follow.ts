// Follows someone reciting: which words of the Quran text have been heard?
// Only words are compared. Vowels and tajweed are beyond speech recognition.

export type WordState = "waiting" | "heard" | "missed";

const LETTER_NAMES: Record<string, string> = {
  ا: "الف", ل: "لام", م: "ميم", ص: "صاد", ر: "را", ك: "كاف", ه: "ها", ي: "يا",
  ع: "عين", ط: "طا", س: "سين", ح: "حا", ق: "قاف", ن: "نون",
};
// Opening letters carry a madd sign and no vowels: الٓمٓ. طه has neither.
const OPENING = /^[^\u064b-\u0650]*$/;

function plain(word: string): string {
  return word
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ|ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0627-\u063a\u0641-\u064a]/g, "") // signs, hamza, punctuation
    .replace(/يي/g, "ي");
}

const isOpening = (word: string) => OPENING.test(word) && plain(word).length <= 5;

/** The ways a word may come out in everyday spelling. */
function spellings(word: string): string[] {
  const base = word.replace(/ءَا/g, "ا").replace(/ىٰ/g, "ى").replace(/وٰ/g, "ا");
  // The small alef is written in some words (مهادا) and left out in others (الرحمن).
  const forms = [plain(base), plain(base.replace(/ٰ/g, "ا"))];
  if (isOpening(word)) {
    // These long drawn letters are hard to recognize, so any of them will do.
    const names = [...plain(word)].map((letter) => LETTER_NAMES[letter] ?? letter);
    forms.push(names.join(""), ...names);
  }
  return [...new Set(forms)];
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Longer words may differ a little; in short ones every letter counts. */
function alike(expected: string[], heard: string): boolean {
  return expected.some((form) => {
    const length = Math.max(form.length, heard.length);
    const allowed = length >= 9 ? 2 : length >= 5 ? 1 : 0;
    return form === heard || (allowed > 0 && distance(form, heard) <= allowed);
  });
}

export const sameWord = (expected: string, heard: string) =>
  alike(spellings(expected), plain(heard));

const MATCH = 1;
const MISSED = -0.6; // so two words in a row are needed to believe a longer jump
const EXTRA = -0.1; // repeating oneself is fine

/** Lines up what was heard with the text and gives the state of every word. */
export function follow(expected: string[], heard: string[]): WordState[] {
  const forms = expected.map(spellings);
  const sounds = heard.map(plain).filter(Boolean);
  const n = forms.length;
  const m = sounds.length;
  type Cell = { score: number; from: [number, number] | null; matched: boolean };
  const table: Cell[][] = [];

  for (let j = 0; j <= m; j++) {
    table.push([]);
    for (let i = 0; i <= n; i++) {
      let best: Cell = { score: i || j ? -Infinity : 0, from: null, matched: false };
      const consider = (di: number, dj: number, gain: number, matched: boolean) => {
        const score = table[j - dj][i - di].score + gain;
        if (score > best.score) best = { score, from: [i - di, j - dj], matched };
      };
      if (j) consider(0, 1, EXTRA, false);
      if (i) consider(1, 0, MISSED, false);
      // One word may be heard as several (يا أيها), opening letters as up to five.
      const most = i && isOpening(expected[i - 1]) ? 5 : 2;
      for (let dj = 1; i && dj <= Math.min(most, j); dj++) {
        if (alike(forms[i - 1], sounds.slice(j - dj, j).join(""))) consider(1, dj, MATCH, true);
      }
      if (i > 1 && j) {
        const both = forms[i - 2].flatMap((a) => forms[i - 1].map((b) => a + b));
        if (alike(both, sounds[j - 1])) consider(2, 1, 2 * MATCH, true);
      }
      table[j].push(best);
    }
  }

  let i = 0;
  for (let k = 1; k <= n; k++) if (table[m][k].score > table[m][i].score) i = k;
  let j = m;
  const states: WordState[] = expected.map(() => "waiting");
  let reached = false;
  while (table[j][i].from) {
    const cell = table[j][i];
    const [pi, pj] = cell.from!;
    if (cell.matched) reached = true;
    for (let k = pi; k < i; k++) if (reached) states[k] = cell.matched ? "heard" : "missed";
    [i, j] = [pi, pj];
  }
  return states;
}
