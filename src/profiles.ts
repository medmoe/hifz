// The people sharing this device. Each has their own progress and settings.
export interface Profile {
  id: string;
  name: string;
  color: number; // index into JEWELS
}

export interface Profiles {
  list: Profile[]; // never empty
  current: string;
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
    if (stored?.list?.length) {
      const known = stored.list.some((p) => p.id === stored.current);
      return known ? stored : { ...stored, current: stored.list[0].id };
    }
  } catch {
    // Unreadable or storage blocked: start with a fresh profile.
  }
  const first: Profile = { id: newId(), name: "Me", color: 0 };
  const profiles = { list: [first], current: first.id };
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

export const addProfile = (p: Profiles, name: string, color: number): Profiles => {
  const profile = { id: newId(), name, color };
  return { list: [...p.list, profile], current: profile.id };
};

export function removeProfile(p: Profiles, id: string): Profiles {
  const list = p.list.filter((profile) => profile.id !== id);
  if (!list.length) return p;
  return { list, current: p.current === id ? list[0].id : p.current };
}

export function forgetData(id: string) {
  localStorage.removeItem(progressKey(id));
  localStorage.removeItem(settingsKey(id));
}
