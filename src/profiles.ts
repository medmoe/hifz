// The people sharing this device. Each has their own progress and settings.
export interface Profile {
  id: string;
  name: string;
  color: number; // index into JEWELS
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
  const first: Profile = { id: newId(), name: "Me", color: 0 };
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
  list: [...p.list, { id: newId(), name, color }],
});

export function removeProfile(p: Profiles, id: string): Profiles {
  const list = p.list.filter((profile) => profile.id !== id);
  return list.length ? { list } : p;
}

const PERSON = "hifz.person";

/** Who is using the app, or null if that has to be asked. Kept for as long as
 * the tab lives, because phones reload pages in the background at any time. */
export function currentPerson({ list }: Profiles): string | null {
  if (list.length === 1) return list[0].id;
  try {
    const id = sessionStorage.getItem(PERSON);
    return list.some((p) => p.id === id) ? id : null;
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
