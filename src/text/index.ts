// Everything the app says. `en.tsx` decides what there is to say; the build
// fails if another language misses something.
import { language } from "../language";
import { useStore } from "../store";
import ar from "./ar";
import en from "./en";
import fr from "./fr";

export type Text = typeof en;
export const TEXTS: Record<"en" | "fr" | "ar", Text> = { en, fr, ar };

/** For messages made outside React. */
export const text = (): Text => TEXTS[language.get()];
export const useText = (): Text => TEXTS[useStore(language)];
