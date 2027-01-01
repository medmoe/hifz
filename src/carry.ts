// Browsers keep separate storage for every address. The microphone needs the
// secure one, so this takes everyone's progress along to it, inside the link.
// The part after # is never sent to a server.
import { JEWELS } from "./gems";
import { loadProfiles, progressKey, saveProfiles, settingsKey, type Profile } from "./profiles";
import { INTERVALS, loadProgress, saveProgress, type AyahRecord, type Progress } from "./progress";
import { tidy, type Settings } from "./session";
import { SURAHS } from "./surahs";

const PORT = 5174; // of `npm run phone:mic`
const PREFIX = "#carry=";

export interface Carried {
  people: { profile: Profile; progress: Progress; settings: Settings | null }[];
}

function stored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** The app at this address, with everyone's progress. */
export function copyLink(address: string): string {
  const people = loadProfiles().list.map((profile) => ({
    profile,
    progress: loadProgress(progressKey(profile.id)),
    settings: stored(settingsKey(profile.id)),
  }));
  const bytes = new TextEncoder().encode(JSON.stringify({ people }));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const data = btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return `${address}${PREFIX}${data}`;
}

export const carryLink = (hostname: string) => copyLink(`https://${hostname}:${PORT}/`);

/** From text the user pasted. The installed app on an iPhone has its own
 * storage, and links open in Safari instead. */
export function readPasted(text: string): Carried | null {
  const at = text.indexOf(PREFIX);
  return at < 0 ? null : readCarried(text.slice(at).trim());
}

type Unknown<T> = { [K in keyof T]?: unknown };
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isProfile(value: unknown): value is Profile {
  if (!isObject(value)) return false;
  const { id, name, color } = value as Unknown<Profile>;
  return (
    typeof id === "string" &&
    /^\w{1,64}$/.test(id) &&
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 20 &&
    Number.isInteger(color) &&
    (color as number) in JEWELS
  );
}

/** Null if it cannot have been made by the app. */
function readRecord([key, value]: [string, unknown]): [string, AyahRecord] | null {
  const [, surah, ayah] = /^(\d+):(\d+)$/.exec(key)?.map(Number) ?? [];
  if (!(ayah >= 1 && ayah <= (SURAHS[surah - 1]?.ayat ?? 0)) || !isObject(value)) return null;
  const { memorized, interval, ...times } = value as Unknown<AyahRecord>;
  const isTime = (time: unknown): time is number => Number.isFinite(time) && (time as number) >= 0;
  const { reviewedAt, updatedAt } = times;
  if (typeof memorized !== "boolean" || !INTERVALS.includes(interval as number)) return null;
  if (!isTime(reviewedAt) || !isTime(updatedAt)) return null;
  // The newest record wins, so one from the future could never be corrected.
  const now = Date.now();
  return [
    key,
    {
      memorized,
      interval: interval as number,
      reviewedAt: Math.min(reviewedAt, now),
      updatedAt: Math.min(updatedAt, now),
    },
  ];
}

/** What a link brings along, or null if there is nothing usable in it. Anyone
 * can write a link, so everything is checked. */
export function readCarried(hash: string): Carried | null {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    const base64 = hash.slice(PREFIX.length).replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!isObject(data) || !Array.isArray(data.people) || !data.people.length) return null;
    const people = data.people.map((person: unknown) => {
      if (!isObject(person)) throw new Error("not a person");
      const { profile, progress, settings } = person;
      if (!isProfile(profile) || !isObject(progress)) throw new Error("not a person");
      const records = Object.entries(progress).map(readRecord);
      if (!records.every((record) => record !== null)) throw new Error("not a record");
      return {
        profile: { id: profile.id, name: profile.name, color: profile.color },
        progress: Object.fromEntries(records),
        settings: isObject(settings) ? tidy(settings) : null,
      };
    });
    return { people };
  } catch {
    return null;
  }
}

/** Adds the people to those already here. Returns false if the browser refused
 * to store something. */
export function bringIn({ people }: Carried): boolean {
  let { list } = loadProfiles();
  // The nameless first person of an app that was never used.
  if (list.length === 1 && list[0].name === "Me") {
    if (!Object.keys(loadProgress(progressKey(list[0].id))).length) list = [];
  }
  let saved = true;
  for (const { profile, progress, settings } of people) {
    const key = progressKey(profile.id);
    const merged = { ...loadProgress(key) };
    for (const [ayah, record] of Object.entries(progress)) {
      if (!merged[ayah] || merged[ayah].updatedAt < record.updatedAt) merged[ayah] = record;
    }
    saved = saveProgress(key, merged) && saved;
    try {
      if (settings && !localStorage.getItem(settingsKey(profile.id))) {
        localStorage.setItem(settingsKey(profile.id), JSON.stringify(settings));
      }
    } catch {
      // Only the convenience of remembering the selection is lost.
    }
    if (!list.some((p) => p.id === profile.id)) list = [...list, profile];
  }
  return saveProfiles({ list }) && saved;
}
