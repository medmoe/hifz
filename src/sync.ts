// Keeps the progress of a family the same on all devices that are signed in.
// The device stays in charge: everything is stored here first (localStorage),
// and goes to the cloud when there is a connection. The newest entry of an
// ayah wins; the database decides that (supabase/migrations/001_sync.sql).
import { isProfile, readRecord } from "./carry";
import { call, checkCode, CloudError, endSession, renew, sendCode, type Session } from "./cloud";
import {
  forgetData,
  isUnused,
  loadProfiles,
  progressKey,
  replacePerson,
  saveProfiles,
  type Profile,
} from "./profiles";
import { loadProgress, saveProgress, type AyahRecord, type Progress } from "./progress";
import { createStore } from "./store";

const ACCOUNT = "hifz.account";
const PENDING = "hifz.signin"; // survives a reload while the user looks for the code
const HOUR = 3_600_000;

interface Account {
  id: string;
  email: string;
  session: Session | null; // null once it has ended
  linked: boolean; // false until it is clear who the people on this device are
  since: number; // number of the last change received
  sentAt: number; // all entries from before this time have been sent
  removed: { id: string; updatedAt: number }[]; // people deleted here, not sent yet
  syncedAt: number;
}

export interface SyncState {
  email: string | null;
  status: "off" | "busy" | "done" | "offline" | "failed" | "ended";
  syncedAt: number;
  questions: Profile[]; // people of this device the account does not know
  family: Profile[]; // people of the account, to choose from
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
const loadAccount = () => read<Account>(ACCOUNT);
const saveAccount = (account: Account) => localStorage.setItem(ACCOUNT, JSON.stringify(account));
/** Changes what is stored now, which may be newer than what was read before. */
function change(part: Partial<Account>) {
  const account = loadAccount();
  if (account) saveAccount({ ...account, ...part });
}

function firstState(): SyncState {
  const account = loadAccount();
  const status = !account ? "off" : account.session ? "done" : "ended";
  const { email = null, syncedAt = 0 } = account ?? {};
  return { email, status, syncedAt, questions: [], family: [] };
}

export const syncState = createStore<SyncState>(firstState());
const show = (part: Partial<SyncState>) => syncState.set({ ...syncState.get(), ...part });

const listeners = new Set<() => void>();
/** Called right after something from another device was stored here. */
export function onNews(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const tellNews = () => listeners.forEach((listener) => listener());

// ---- Signing in and out

export function pendingEmail(): string | null {
  const pending = read<{ email: string; at: number }>(PENDING);
  return pending && Date.now() - pending.at < HOUR ? pending.email : null;
}

export const forgetPending = () => localStorage.removeItem(PENDING);

export async function requestCode(email: string) {
  await sendCode(email);
  localStorage.setItem(PENDING, JSON.stringify({ email, at: Date.now() }));
}

export async function signIn(code: string) {
  const email = pendingEmail();
  if (!email) throw new CloudError("failed", "Please ask for a new code.");
  const { id, session } = await checkCode(email, code);
  const old = loadAccount();
  saveAccount(
    old?.id === id
      ? { ...old, email, session }
      : { id, email, session, linked: false, since: 0, sentAt: 0, removed: [], syncedAt: 0 },
  );
  forgetPending();
  syncState.set(firstState());
  await syncNow();
}

/** Who the people of this device are in the account; null is someone new. */
export async function answer(answers: Record<string, string | null>) {
  for (const [id, known] of Object.entries(answers)) {
    const person = syncState.get().family.find((p) => p.id === known);
    if (person && !replacePerson(id, person)) {
      throw new CloudError("failed", "There is not enough space on this device.");
    }
  }
  change({ linked: true });
  show({ questions: [], family: [] });
  tellNews();
  await syncNow();
}

export async function signOut(removeProgress: boolean) {
  const account = loadAccount();
  if (removeProgress) {
    await syncNow();
    if (syncState.get().status !== "done" || syncState.get().questions.length) {
      throw new CloudError(
        "failed",
        "Your newest progress could not be sent, so nothing was removed. Check your connection.",
      );
    }
  }
  forgetAccount();
  if (removeProgress) {
    for (const { id } of loadProfiles().list) forgetData(id);
    saveProfiles({ list: [] });
    tellNews();
  }
  if (account?.session) await endSession(account.session.access).catch(() => {});
}

export async function deleteAccount() {
  await withAccess((access) => call("delete_account", {}, access));
  forgetAccount();
}

function forgetAccount() {
  localStorage.removeItem(ACCOUNT);
  syncState.set(firstState());
}

// ---- Syncing

let timer: ReturnType<typeof setTimeout> | undefined;
/** After a change. Waits a moment, because changes often come together. */
export function syncSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 2000);
}

export function startSync() {
  void syncNow();
  window.addEventListener("online", () => void syncNow());
  // Also when leaving, so that the next device has everything.
  document.addEventListener("visibilitychange", () => void syncNow());
  setInterval(() => void (!document.hidden && syncNow()), 5 * 60_000);
  // Another tab signed in or out.
  window.addEventListener("storage", (e) => {
    if (e.key === ACCOUNT && loadAccount()?.email !== (syncState.get().email ?? undefined)) {
      syncState.set(firstState());
    }
  });
}

export function personRemoved(id: string) {
  const account = loadAccount();
  if (account) change({ removed: [...account.removed, { id, updatedAt: Date.now() }] });
}

/** For entries that are older than the last sync, but new here. */
export const sendEverything = () => change({ sentAt: 0 });

let running: Promise<void> | null = null;
let again = false;
/** Never fails; how it went is in syncState. */
export function syncNow(): Promise<void> {
  again = true;
  running ??= (async () => {
    while (again) {
      again = false;
      await oneTabAtATime(syncOnce);
    }
  })().finally(() => (running = null));
  return running;
}

const oneTabAtATime = (work: () => Promise<void>): Promise<void> =>
  globalThis.navigator?.locks ? navigator.locks.request("hifz-sync", work) : work();

async function syncOnce() {
  const account = loadAccount();
  if (!account?.session) return;
  if (!account.linked && syncState.get().questions.length) return; // waits for answers
  show({ status: "busy" });
  try {
    if (account.linked || (await link())) await exchange();
    const now = loadAccount();
    if (now) show({ status: "done", syncedAt: now.syncedAt });
  } catch (e) {
    if (!loadAccount()) return; // signed out meanwhile
    const kind = e instanceof CloudError ? e.kind : "failed";
    show({ status: kind === "denied" ? "ended" : kind });
  }
}

/** On the first sync of a device. False if the user has to answer first. */
async function link(): Promise<boolean> {
  const { people } = await ask([], [], 0);
  const family = people.filter((p) => !p.deleted).map(toProfile);
  const questions = loadProfiles().list.filter(
    (local) => !isUnused(local) && !people.some((p) => p.id === local.id),
  );
  if (family.length && questions.length) {
    show({ questions, family });
    return false;
  }
  change({ linked: true });
  return true;
}

interface RemotePerson {
  id: string;
  name: string;
  color: number;
  deleted: boolean;
  updated_at: number;
}
interface RemoteRecord {
  person: string;
  surah: number;
  ayah: number;
  memorized: boolean;
  reviewed_at: number;
  days: number;
  updated_at: number;
}
interface News {
  people: RemotePerson[];
  records: RemoteRecord[];
  since: number;
}

const toProfile = ({ id, name, color, updated_at }: RemotePerson): Profile => ({
  id,
  name,
  color,
  updatedAt: updated_at,
});

const ask = (changed_people: RemotePerson[], changed_records: RemoteRecord[], since: number) =>
  withAccess((access) => call("sync", { changed_people, changed_records, since }, access)) as Promise<News>;

/** Renews the sign-in when it is old, or when the cloud says so. */
async function withAccess<T>(work: (access: string) => Promise<T>): Promise<T> {
  const { id, session } = loadAccount() ?? {};
  // Meanwhile someone may have signed out, or in with another address.
  const keep = (next: Session | null) => loadAccount()?.id === id && change({ session: next });
  if (!session) throw new CloudError("denied", "Please sign in again.");
  if (session.expiresAt - Date.now() > 60_000) {
    try {
      return await work(session.access);
    } catch (e) {
      if (!(e instanceof CloudError && e.kind === "denied")) throw e;
    }
  }
  let next: Session;
  try {
    next = await renew(session.refresh);
  } catch (e) {
    if (e instanceof CloudError && e.kind === "denied") keep(null);
    throw e;
  }
  keep(next);
  return work(next.access);
}

async function exchange() {
  const before = loadAccount()!;
  const startedAt = Date.now();
  // A day more than necessary, in case the clock was changed meanwhile. All of
  // it if the clock went far back.
  const from = startedAt < before.sentAt ? 0 : before.sentAt - 24 * HOUR;
  const list = loadProfiles().list.filter((p) => isProfile(p) && !isUnused(p));
  const sent = new Map<string, Progress>();
  const people: RemotePerson[] = [
    ...list.map(({ id, name, color, updatedAt = 0 }) => ({
      id,
      name,
      color,
      deleted: false,
      updated_at: updatedAt,
    })),
    ...before.removed.map(({ id, updatedAt }) => ({
      id,
      name: "",
      color: 0,
      deleted: true,
      updated_at: updatedAt,
    })),
  ];
  const records: RemoteRecord[] = [];
  for (const { id } of list) {
    const changed = Object.entries(loadProgress(progressKey(id))).filter(
      (entry) => entry[1].updatedAt >= from && readRecord(entry, Infinity),
    );
    sent.set(id, Object.fromEntries(changed));
    for (const [key, r] of changed) {
      const [surah, ayah] = key.split(":").map(Number);
      const { memorized, reviewedAt, interval, updatedAt } = r;
      records.push({
        person: id,
        surah,
        ayah,
        memorized,
        reviewed_at: Math.round(reviewedAt),
        days: interval,
        updated_at: Math.round(updatedAt),
      });
    }
  }

  const news = await ask(people, records, before.since);

  // From here on nothing waits, so nothing can change in between.
  const account = loadAccount();
  if (account?.id !== before.id) return;
  const removed = account.removed.filter((r) => !before.removed.some((b) => b.id === r.id));
  const gone = new Set(removed.map((r) => r.id));
  const changed = store(news, sent, gone);
  saveAccount({
    ...account,
    since: news.since,
    // Unless sendEverything was called meanwhile.
    sentAt: account.sentAt === before.sentAt ? startedAt : account.sentAt,
    removed,
    syncedAt: Date.now(),
  });
  if (changed) tellNews();
}

/** Stores what came from the cloud. True if that changed anything here. */
function store(news: News, sent: Map<string, Progress>, gone: Set<string>): boolean {
  let changed = false;
  const old = loadProfiles().list;
  let list = old;
  for (const person of news.people) {
    const here = list.find((p) => p.id === person.id);
    if (person.deleted) {
      if (!here) continue;
      list = list.filter((p) => p !== here);
      forgetData(person.id);
    } else {
      const profile = toProfile(person);
      if (!isProfile(profile) || gone.has(person.id)) continue;
      if (!here) list = [...list, profile];
      else if ((here.updatedAt ?? 0) <= person.updated_at) {
        if (here.name === profile.name && here.color === profile.color) continue;
        list = list.map((p) => (p === here ? profile : p));
      }
    }
  }
  // The nameless first person of an app that was never used.
  if (list.some((p) => !isUnused(p))) list = list.filter((p) => !isUnused(p));
  if (list.length !== old.length || list.some((p, i) => p !== old[i])) {
    if (!saveProfiles({ list })) throw new Error("storage is full");
    changed = true;
  }

  const byPerson = new Map<string, [string, AyahRecord][]>();
  for (const r of news.records) {
    const record = readRecord(
      [
        `${r.surah}:${r.ayah}`,
        { memorized: r.memorized, interval: r.days, reviewedAt: r.reviewed_at, updatedAt: r.updated_at },
      ],
      Infinity, // the database has checked the times, and its clock is right
    );
    if (!record || !list.some((p) => p.id === r.person)) continue;
    const records = byPerson.get(r.person);
    if (records) records.push(record);
    else byPerson.set(r.person, [record]);
  }
  for (const [id, records] of byPerson) {
    const progress = loadProgress(progressKey(id));
    const next = { ...progress };
    let different = false;
    for (const [key, record] of records) {
      const here = progress[key];
      if (here && same(here, record)) continue;
      // What was sent comes back with its time corrected, if that was wrong.
      const before = sent.get(id)?.[key];
      const untouched = here && before && same(here, before);
      if (here && !untouched && here.updatedAt >= record.updatedAt) continue;
      next[key] = record;
      different = true;
    }
    if (!different) continue;
    if (!saveProgress(progressKey(id), next)) throw new Error("storage is full");
    changed = true;
  }
  return changed;
}

const same = (a: AyahRecord, b: AyahRecord) =>
  a.memorized === b.memorized &&
  a.interval === b.interval &&
  a.reviewedAt === b.reviewedAt &&
  a.updatedAt === b.updatedAt;
