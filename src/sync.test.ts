import { beforeEach, expect, test, vi } from "vitest";
import { CODE, FakeCloud } from "../e2e/cloud";
import { addProfile, loadProfiles, progressKey, removeProfile, saveProfiles } from "./profiles";
import { loadProgress, saveProgress, withMemorized } from "./progress";

const EMAIL = "family@example.com";
const DAY = 86_400_000;
let cloud: FakeCloud;

type Sync = typeof import("./sync");
/** A phone or computer with storage of its own. */
class Device {
  data = new Map<string, string>();
  sync!: Sync;
  constructor(readonly clock = 0) {}
  /** What follows happens on this device. Also as if the app was reopened. */
  async use(): Promise<Sync> {
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => this.data.get(k) ?? null,
      setItem: (k: string, v: string) => void this.data.set(k, v),
      removeItem: (k: string) => void this.data.delete(k),
    });
    vi.stubGlobal("sessionStorage", localStorage);
    vi.resetModules();
    return (this.sync = await import("./sync"));
  }
  async signIn() {
    await this.sync.requestCode(EMAIL);
    await this.sync.signIn(CODE);
  }
}

let time: number;
beforeEach(() => {
  cloud = new FakeCloud();
  time = 1_800_000_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => (time += 1000));
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!cloud.online) throw new TypeError("offline");
    const auth = new Headers(init.headers).get("authorization");
    const { status, body } = cloud.handle(url, JSON.parse(init.body as string), auth?.slice(7) ?? null);
    return new Response(body === null ? null : JSON.stringify(body), { status });
  });
});

const person = (name: string) => loadProfiles().list.find((p) => p.name === name)!;
const names = () => loadProfiles().list.map((p) => p.name);
const mark = (name: string, key: string, memorized = true) => {
  const at = progressKey(person(name).id);
  saveProgress(at, withMemorized(loadProgress(at), key, memorized, Date.now()));
};
const knows = (name: string) =>
  Object.entries(loadProgress(progressKey(person(name).id)))
    .filter(([, r]) => r.memorized)
    .map(([key]) => key)
    .sort();
const add = (name: string) => saveProfiles(addProfile(loadProfiles(), name, 1));
const rename = (from: string, to: string) =>
  saveProfiles({
    list: loadProfiles().list.map((p) => (p.name === from ? { ...p, name: to, updatedAt: Date.now() } : p)),
  });

/** A phone with Yusuf's progress, signed in, and a new computer. */
async function family() {
  const phone = new Device();
  await phone.use();
  rename("Me", "Yusuf");
  mark("Yusuf", "112:1");
  await phone.signIn();
  const computer = new Device();
  await computer.use();
  loadProfiles();
  await computer.signIn();
  return { phone, computer };
}

test("a new device receives the family, without an extra person", async () => {
  await family();
  expect(names()).toEqual(["Yusuf"]);
  expect(knows("Yusuf")).toEqual(["112:1"]);
});

test("changes travel both ways, and undoing too", async () => {
  const { phone, computer } = await family();
  mark("Yusuf", "112:2");
  await computer.sync.syncNow();
  await phone.use();
  mark("Yusuf", "112:3");
  await phone.sync.syncNow();
  expect(knows("Yusuf")).toEqual(["112:1", "112:2", "112:3"]);
  mark("Yusuf", "112:1", false);
  await phone.sync.syncNow();
  await computer.use();
  await computer.sync.syncNow();
  expect(knows("Yusuf")).toEqual(["112:2", "112:3"]);
});

test("without a connection nothing is lost, and it is sent later", async () => {
  const { phone, computer } = await family();
  cloud.online = false;
  mark("Yusuf", "112:4");
  await computer.sync.syncNow();
  expect(computer.sync.syncState.get().status).toBe("offline");
  cloud.online = true;
  await computer.sync.syncNow();
  expect(computer.sync.syncState.get().status).toBe("done");
  await phone.use();
  await phone.sync.syncNow();
  expect(knows("Yusuf")).toContain("112:4");
});

test("what is marked while syncing is kept and sent", async () => {
  const { computer } = await family();
  const answer = fetch;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const response = await answer(url, init);
    vi.stubGlobal("fetch", answer);
    mark("Yusuf", "112:2");
    return response;
  });
  await computer.sync.syncNow();
  await computer.sync.syncNow();
  expect(knows("Yusuf")).toEqual(["112:1", "112:2"]);
  expect([...cloud.families.get(EMAIL)!.records.keys()].some((k) => k.endsWith("112:2"))).toBe(true);
});

test("a clock that was wrong does not stop later corrections", async () => {
  const { phone, computer } = await family();
  time += 300 * DAY;
  mark("Yusuf", "112:2"); // the clock of the computer is far ahead
  time -= 300 * DAY;
  await computer.sync.syncNow();
  await phone.use();
  await phone.sync.syncNow();
  mark("Yusuf", "112:2", false);
  await phone.sync.syncNow();
  await computer.use();
  await computer.sync.syncNow();
  expect(knows("Yusuf")).toEqual(["112:1"]);
});

test("a device that was used before asks who its people are", async () => {
  await family();
  const tablet = new Device();
  await tablet.use();
  mark("Me", "112:1", false);
  mark("Me", "114:1");
  add("Maryam");
  mark("Maryam", "1:1");
  await tablet.signIn();
  const { questions, family: known } = tablet.sync.syncState.get();
  expect(questions.map((q) => q.name)).toEqual(["Me", "Maryam"]);
  expect(cloud.families.get(EMAIL)!.people.size).toBe(1); // nothing was sent yet
  await tablet.sync.answer({ [questions[0].id]: known[0].id, [questions[1].id]: null });
  expect(names().sort()).toEqual(["Maryam", "Yusuf"]);
  expect(knows("Yusuf")).toEqual(["114:1"]); // 112:1 was undone here later
  expect(knows("Maryam")).toEqual(["1:1"]);
  expect(cloud.families.get(EMAIL)!.people.size).toBe(2);
});

test("names change everywhere, and the newest name wins", async () => {
  const { phone, computer } = await family();
  rename("Yusuf", "Yousef");
  await computer.sync.syncNow();
  await phone.use();
  await phone.sync.syncNow();
  expect(names()).toEqual(["Yousef"]);
});

test("a person deleted on one device disappears from the others", async () => {
  const { phone, computer } = await family();
  add("Maryam");
  mark("Maryam", "1:1");
  await computer.sync.syncNow();
  await phone.use();
  await phone.sync.syncNow();
  expect(names()).toEqual(["Yusuf", "Maryam"]);
  const { id } = person("Maryam");
  saveProfiles(removeProfile(loadProfiles(), id));
  phone.sync.personRemoved(id);
  await phone.sync.syncNow();
  expect(names()).toEqual(["Yusuf"]);
  await computer.use();
  await computer.sync.syncNow();
  expect(names()).toEqual(["Yusuf"]);
  expect(computer.data.has(progressKey(id))).toBe(false);
});

test("a wrong code is explained, and the right one still works", async () => {
  const phone = new Device();
  const sync = await phone.use();
  await sync.requestCode(EMAIL);
  await expect(sync.signIn("000000")).rejects.toThrow(/not right/);
  // The app is often reloaded while the user looks for the code.
  const again = await phone.use();
  expect(again.pendingEmail()).toBe(EMAIL);
  await again.signIn(CODE);
  expect(again.syncState.get().email).toBe(EMAIL);
  expect(again.pendingEmail()).toBeNull();
});

test("an ended session asks to sign in again and then goes on", async () => {
  const { computer } = await family();
  cloud.endSessions();
  mark("Yusuf", "112:2");
  await computer.sync.syncNow();
  expect(computer.sync.syncState.get().status).toBe("ended");
  await computer.signIn();
  expect(computer.sync.syncState.get()).toMatchObject({ status: "done", questions: [] });
  expect(cloud.families.get(EMAIL)!.records.size).toBe(2);
});

test("an old sign-in is renewed by itself", async () => {
  const { computer } = await family();
  time += 2 * 3_600_000;
  await computer.sync.syncNow();
  expect(computer.sync.syncState.get().status).toBe("done");
  expect(cloud.calls.at(-2)).toMatch(/token\?grant_type=refresh_token/);
});

test("signing out keeps the progress here, or takes it away if asked", async () => {
  const { phone, computer } = await family();
  await computer.sync.signOut(false);
  expect(knows("Yusuf")).toEqual(["112:1"]);
  expect(computer.sync.syncState.get().email).toBeNull();
  await phone.use();
  mark("Yusuf", "112:2");
  cloud.online = false;
  await expect(phone.sync.signOut(true)).rejects.toThrow(/connection/);
  expect(knows("Yusuf")).toEqual(["112:1", "112:2"]);
  cloud.online = true;
  await phone.sync.signOut(true); // sends what is new first
  expect(names()).toEqual(["Me"]);
  expect(cloud.families.get(EMAIL)!.records.size).toBe(2);
});

test("deleting the account empties the cloud, not the device", async () => {
  const { computer } = await family();
  await computer.sync.deleteAccount();
  expect(cloud.families.size).toBe(0);
  expect(knows("Yusuf")).toEqual(["112:1"]);
  expect(computer.sync.syncState.get().email).toBeNull();
});

test("without an account nothing is ever sent", async () => {
  const sync = await new Device().use();
  mark("Me", "112:1");
  await sync.syncNow();
  expect(cloud.calls).toEqual([]);
});

test("screens hear of news at once, and only of news", async () => {
  const { phone, computer } = await family();
  mark("Yusuf", "112:2");
  await computer.sync.syncNow();
  await phone.use();
  const heard = vi.fn();
  phone.sync.onNews(heard);
  await phone.sync.syncNow();
  expect(heard).toHaveBeenCalledOnce();
  await phone.sync.syncNow();
  expect(heard).toHaveBeenCalledOnce();
});

test("progress pasted later is sent, although it is old", async () => {
  const { computer } = await family();
  const at = progressKey(person("Yusuf").id);
  const old = { memorized: true, reviewedAt: 5, interval: 7, updatedAt: 5 };
  saveProgress(at, { ...loadProgress(at), "1:1": old });
  computer.sync.sendEverything();
  await computer.sync.syncNow();
  expect(cloud.families.get(EMAIL)!.records.size).toBe(2);
});

test("an entry the cloud would refuse is not sent, and does not end the sign-in", async () => {
  const { computer } = await family();
  const at = progressKey(person("Yusuf").id);
  const now = Date.now();
  saveProgress(at, { "999:1": { memorized: true, reviewedAt: now, interval: 7, updatedAt: now } });
  await computer.sync.syncNow();
  expect(cloud.families.get(EMAIL)!.records.size).toBe(1);
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 400 }));
  await computer.sync.syncNow();
  expect(computer.sync.syncState.get().status).toBe("failed");
});
