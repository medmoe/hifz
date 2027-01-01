// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test } from "vitest";
import { onlyDigits } from "./digits";
import { language, LANGUAGES, pickLanguage, setLanguage, type Language } from "./language";
import { addProfile, isUnused, loadProfiles, renameUnused } from "./profiles";
import { DEFAULTS } from "./session";
import { TEXTS, text } from "./text";

afterEach(() => {
  setLanguage("en");
  localStorage.clear();
});

test.each([
  [["fr-CA", "en"], "fr"],
  [["ar-DZ"], "ar"],
  [["de-DE", "ar_EG", "en"], "ar"],
  [["tr"], "en"],
  [[], "en"],
])("a phone set to %j shows %s", (wanted, expected) => {
  expect(pickLanguage(wanted)).toBe(expected);
});

test("choosing a language is remembered and turns the page around for Arabic", () => {
  setLanguage("ar");
  expect(document.documentElement).toMatchObject({ lang: "ar", dir: "rtl" });
  expect(localStorage.getItem("hifz.language")).toBe("ar");
  expect(text().myTreasure).toBe("كنزي");
  setLanguage("fr");
  expect(document.documentElement).toMatchObject({ lang: "fr", dir: "ltr" });
  expect(language.get()).toBe("fr");
});

const languages = Object.keys(LANGUAGES) as Language[];

test.each(languages)("%s has a name of its own for all 114 surahs", (lang) => {
  const names = Array.from({ length: 114 }, (_, i) => TEXTS[lang].surah(i + 1));
  expect(names.every(Boolean)).toBe(true);
  expect(new Set(names).size).toBe(114);
});

test("the French names are in the right order", () => {
  const { surah } = TEXTS.fr;
  expect([1, 2, 18, 36, 55, 67, 78, 97, 112, 114].map(surah)).toEqual(
    ["Al-Fatiha", "Al-Baqara", "Al-Kahf", "Ya-Sin", "Ar-Rahman", "Al-Mulk", "An-Naba", "Al-Qadr", "Al-Ikhlas", "An-Nas"],
  );
  // The same skeleton of consonants as the English name, except for these.
  const bones = (name: string) =>
    name.toLowerCase().replace(/ou|oo/g, "u").replace(/[^a-z]/g, "").replace(/[aeiouyw]/g, "").replace(/(.)\1+/g, "$1");
  const different = Array.from({ length: 114 }, (_, i) => i + 1).filter(
    (n) => bones(surah(n)) !== bones(TEXTS.en.surah(n)),
  );
  expect(different).toEqual(different.filter((n) => [3, 20, 36, 40, 58, 93].includes(n)));
});

/** Everything a language says, with examples in the place of numbers and names. */
function everything(lang: Language): Record<string, string> {
  const say = (value: unknown, key: string): string => {
    if (typeof value === "function") {
      if (key === "names") return value(["X", "Y"]);
      if (key === "sessionSummary") {
        return value({ ...DEFAULTS, each: 2, cumulative: true, silentTurn: true, reciter: "husary" });
      }
      if (key === "offlineState") return value("X", 2, 4, "both");
      return say(value(...Array.from({ length: value.length }, (_, i) => i + 2)), key);
    }
    return typeof value === "string" ? value : renderToStaticMarkup(<>{value}</>);
  };
  const { errors, voices, jewels, locale: _, ...rest } = TEXTS[lang];
  const groups = Object.entries({ ...errors, ...voices, ...jewels, ...rest });
  return Object.fromEntries(groups.map(([key, value]) => [key, say(value, key)]));
}

test("nothing was left in English", () => {
  const en = everything("en");
  const same = (lang: Language) =>
    Object.entries(everything(lang)).filter(([key, said]) => said === en[key]).map(([key]) => key);
  expect(same("ar")).toEqual([]);
  // Words that really are the same in French.
  expect(same("fr").sort()).toEqual(["3", "6", "abdul_basit", "code", "juz", "names", "pause", "surah"].sort());
});

test("Arabic has no Latin words other than names", () => {
  const known = /Hifz|Tanzil|EveryAyah|quran-align|Colin Fair|CC BY|TinyASR|Apache|Silero VAD|MIT|Supabase|Mailjet|\bX\b|\bY\b/g;
  for (const [key, said] of Object.entries(everything("ar"))) {
    expect([key, said.replace(/<[^>]+>/g, "").replace(known, "")]).toEqual([key, expect.not.stringMatching(/[a-z]/i)]);
  }
});

test("French puts a no-break space before : ; ? ! and inside « »", () => {
  for (const said of Object.values(everything("fr"))) {
    const plain = said.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
    expect(plain).not.toMatch(/[^\u00a0][:;?!»]|«[^\u00a0]|~/);
  }
});

test("Arabic counts in its own way", () => {
  const { toPolish, polishIn } = TEXTS.ar;
  expect([1, 2, 3, 10, 11, 100, 103].map(toPolish)).toEqual(
    ["آية واحدة", "آيتان", "3 آيات", "10 آيات", "11 آية", "100 آية", "103 آيات"].map((n) => `للمراجعة: ${n}`),
  );
  expect(polishIn(2)).toContain("يومين");
  expect(polishIn(30)).toContain("30 يومًا");
});

test("digits of Arabic keyboards are understood", () => {
  expect(onlyDigits("١٢٣ ٤٥٦")).toBe("123456");
  expect(onlyDigits("۷۸9a")).toBe("789");
});

test("the nameless first person follows the language, everyone else keeps their name", () => {
  const first = loadProfiles();
  expect(first.list[0].name).toBe("Me");
  setLanguage("ar");
  const both = renameUnused(addProfile(first, "Maryam", 1));
  expect(both.list.map((p) => p.name)).toEqual(["أنا", "Maryam"]);
  expect(both.list.map(isUnused)).toEqual([true, false]);
});
