// The people sharing this device. Each has their own progress and settings.
import { text, TEXTS } from "./text";
import { loadProgress, newest, saveProgress } from "./progress";

export interface Profile {
  id: string;
  name: string;
  color: number; // index into JEWELS
  updatedAt?: number; // of the name and jewel; the newest wins when devices sync
}

export interface Profiles {
  list: Profile[]; // never empty
}

const KEY = "hifz.profiles";
export const progressKey = (id: string) => `hifz.progress.${id}`;
export const settingsKey = (id: string) => `hifz.settings.${id}`;

// randomUUID is missing on plain http, as used over home Wi-Fi.
const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");

export function loadProfiles(): Profiles {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null") as Profiles | null;
    if (stored?.list?.length) return { list: stored.list };
  } catch {
    // Unreadable or storage blocked: start with a fresh profile.
  }
  const first: Profile = { id: newId(), name: text().me, color: 0 };
  const profiles = { list: [first] };
  if (saveProfiles(profiles)) adoptOldData(first.id);
  return profiles;
}

/** Before profiles existed there was one unnamed set of data. */
function adoptOldData(id: string) {
  for (const [old, key] of [
    ["hifz.progress", progressKey(id)],
    ["hifz.settings", settingsKey(id)],
  ]) {
    const value = localStorage.getItem(old);
    if (value === null) continue;
    localStorage.setItem(key, value);
    localStorage.removeItem(old);
  }
}

export function saveProfiles(profiles: Profiles): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(profiles));
    return true;
  } catch {
    return false;
  }
}

export const addProfile = (p: Profiles, name: string, color: number): Profiles => ({
  list: [...p.list, { id: newId(), name, color, updatedAt: Date.now() }],
});

export const editProfile = (p: Profiles, old: Profile, name: string, color: number): Profiles => ({
  list: p.list.map((profile) =>
    profile.id === old.id
      ? { ...profile, name, color, updatedAt: Math.max(Date.now(), (profile.updatedAt ?? 0) + 1) }
      : profile,
  ),
});

/** The nameless first person of an app that was never used. */
export const isUnused = ({ id, name, updatedAt }: Profile): boolean =>
  Object.values(TEXTS).some((t) => t.me === name) && !updatedAt && !Object.keys(loadProgress(progressKey(id))).length;

/** After a change of language, for someone who never did anything yet. */
export const renameUnused = ({ list }: Profiles): Profiles => ({
  list: list.map((p) => (isUnused(p) ? { ...p, name: text().me } : p)),
});

/** This person turned out to be that one: puts their progress together. False
 * if the browser refused to store it. */
export function replacePerson(id: string, person: Profile): boolean {
  const key = progressKey(person.id);
  if (!saveProgress(key, newest(loadProgress(key), loadProgress(progressKey(id))))) return false;
  const list = loadProfiles().list.filter((p) => p.id !== id && p.id !== person.id);
  if (!saveProfiles({ list: [...list, person] })) return false;
  const settings = localStorage.getItem(settingsKey(id));
  forgetData(id); // first, as it makes room
  if (settings && !localStorage.getItem(settingsKey(person.id))) {
    localStorage.setItem(settingsKey(person.id), settings);
  }
  if (currentId() === id) rememberPerson(person.id);
  return true;
}

export function removeProfile(p: Profiles, id: string): Profiles {
  const list = p.list.filter((profile) => profile.id !== id);
  return list.length ? { list } : p;
}

const PERSON = "hifz.person";

/** Who is using the app, or null if that has to be asked. Kept for as long as
 * the tab lives, because phones reload pages in the background at any time. */
export function currentPerson({ list }: Profiles): string | null {
  if (list.length === 1) return list[0].id;
  const id = currentId();
  return list.some((p) => p.id === id) ? id : null;
}

function currentId(): string | null {
  try {
    return sessionStorage.getItem(PERSON);
  } catch {
    return null;
  }
}

export function rememberPerson(id: string | null) {
  try {
    if (id) sessionStorage.setItem(PERSON, id);
    else sessionStorage.removeItem(PERSON);
  } catch {
    // The app will ask again after a reload.
  }
}

export function forgetData(id: string) {
  localStorage.removeItem(progressKey(id));
  localStorage.removeItem(settingsKey(id));
}
