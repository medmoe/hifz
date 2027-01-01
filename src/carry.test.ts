import { beforeEach, expect, test, vi } from "vitest";
import { bringIn, carryLink, copyLink, readCarried, readPasted } from "./carry";
import { loadProfiles, progressKey, settingsKey } from "./profiles";
import type { AyahRecord } from "./progress";

const record = (updatedAt: number, memorized = true): AyahRecord => ({
  memorized,
  reviewedAt: updatedAt,
  interval: 7,
  updatedAt,
});
const put = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));
const get = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null");

function freshStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
}
beforeEach(freshStorage);

const YUSUF = { id: "y1", name: "Yusuf يوسف", color: 0 };
const MARYAM = { id: "m1", name: "Maryam", color: 1 };

function link() {
  put("hifz.profiles", { list: [YUSUF, MARYAM] });
  put(progressKey("y1"), { "112:1": record(100), "112:2": record(100) });
  put(settingsKey("y1"), { surah: 114, first: 2, count: 3 });
  return carryLink("192.168.1.20");
}

test("everything arrives at the secure address", () => {
  const url = new URL(link());
  expect(url.origin).toBe("https://192.168.1.20:5174");
  expect(url.search).toBe(""); // nothing is sent to a server
  freshStorage();
  loadProfiles(); // as made by the app when it is opened there for the first time
  bringIn(readCarried(url.hash)!);
  expect(loadProfiles().list).toEqual([YUSUF, MARYAM]);
  expect(get(progressKey("y1"))["112:2"]).toEqual(record(100));
  expect(get(settingsKey("y1"))).toMatchObject({ surah: 114, first: 2, count: 3 });
});

test("progress already there is kept, and the newest record of an ayah wins", () => {
  const { hash } = new URL(link());
  freshStorage();
  put("hifz.profiles", { list: [{ id: "z1", name: "Zayd", color: 2 }, YUSUF] });
  put(progressKey("y1"), { "112:1": record(200, false), "112:2": record(50), "1:1": record(60) });
  put(settingsKey("y1"), { surah: 2 });
  bringIn(readCarried(hash)!);
  bringIn(readCarried(hash)!); // opening the link twice changes nothing more
  expect(loadProfiles().list.map((p) => p.name)).toEqual(["Zayd", "Yusuf يوسف", "Maryam"]);
  expect(get(progressKey("y1"))).toEqual({
    "112:1": record(200, false),
    "112:2": record(100),
    "1:1": record(60),
  });
  expect(get(settingsKey("y1"))).toEqual({ surah: 2 });
});

test("an only person with progress is not dropped, even when called Me", () => {
  const { hash } = new URL(link());
  freshStorage();
  const me = loadProfiles().list[0];
  put(progressKey(me.id), { "1:1": record(1) });
  bringIn(readCarried(hash)!);
  expect(loadProfiles().list[0]).toEqual(me);
});

test("a damaged or made-up link is ignored", () => {
  const encode = (value: unknown) =>
    `#carry=${Buffer.from(JSON.stringify(value)).toString("base64url")}`;
  for (const hash of [
    "",
    "#surah",
    "#carry=",
    "#carry=%%%",
    encode(null),
    encode({ people: [] }),
    encode({ people: [{ profile: { id: "a", name: 5, color: 0 }, progress: {} }] }),
    encode({ people: [{ profile: { id: "a", name: "A", color: 99 }, progress: {} }] }),
    encode({ people: [{ profile: YUSUF, progress: { "112:1": { memorized: "yes" } } }] }),
    encode({ people: [{ profile: YUSUF, progress: { "112:9": record(1) } }] }),
    encode({ people: [{ profile: YUSUF, progress: { "112:1": record(-1) } }] }),
    encode({ people: [{ profile: YUSUF, progress: { "112:1": { ...record(1), interval: -5 } } }] }),
  ]) {
    expect([hash, readCarried(hash)]).toEqual([hash, null]);
  }
});

test("progress can be copied and pasted into the installed app", () => {
  link();
  const text = copyLink("https://example.org/hifz/");
  expect(text).toMatch(/^https:\/\/example\.org\/hifz\/#carry=/);
  expect(readPasted(` ${text}\n`)?.people.map((p) => p.profile)).toEqual([YUSUF, MARYAM]);
  expect(readPasted("something else")).toBeNull();
});

test("a record from the future cannot win forever", () => {
  put("hifz.profiles", { list: [YUSUF] });
  put(progressKey("y1"), { "112:1": record(9e15, false) });
  const { hash } = new URL(carryLink("192.168.1.20"));
  const before = Date.now();
  const { updatedAt, reviewedAt } = readCarried(hash)!.people[0].progress["112:1"];
  for (const time of [updatedAt, reviewedAt]) {
    expect(time).toBeGreaterThanOrEqual(before);
    expect(time).toBeLessThanOrEqual(Date.now());
  }
});
