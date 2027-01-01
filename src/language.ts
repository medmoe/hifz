// The language of the app. It follows the phone until the user picks another.
import { createStore } from "./store";

/** Each in its own words, for people who cannot read the others. */
export const LANGUAGES = { en: "English", fr: "Français", ar: "العربية" };
export type Language = keyof typeof LANGUAGES;

const KEY = "hifz.language"; // for the device, not for a person

const isLanguage = (value: unknown): value is Language =>
  typeof value === "string" && Object.hasOwn(LANGUAGES, value);

/** The first language of the phone that the app knows, otherwise English. */
export function pickLanguage(wanted: readonly string[]): Language {
  return wanted.map((tag) => tag.toLowerCase().split(/[-_]/)[0]).find(isLanguage) ?? "en";
}

function firstLanguage(): Language {
  try {
    const chosen = localStorage.getItem(KEY);
    if (isLanguage(chosen)) return chosen;
  } catch {
    // Storage blocked: use the language of the phone.
  }
  return pickLanguage(globalThis.navigator?.languages ?? []);
}

export const language = createStore<Language>(firstLanguage());

/** Tells the browser, which mirrors the page for Arabic. */
export function applyLanguage() {
  const now = language.get();
  document.documentElement.lang = now;
  document.documentElement.dir = now === "ar" ? "rtl" : "ltr";
}

export function setLanguage(next: Language) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // It will be forgotten when the app is closed.
  }
  language.set(next);
  applyLanguage();
}
