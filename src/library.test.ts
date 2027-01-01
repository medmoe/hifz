import { beforeEach, expect, test, vi } from "vitest";
import { estimateBytes, Library, savedAyat } from "./library";
import { VOICES } from "./session";
import { clipUrl } from "./track";

/** Enough of the browser's Cache for these tests. */
function fakeCaches() {
  const files = new Map<string, Response>();
  const cache = {
    keys: async () => [...files.keys()].map((url) => new Request(url)),
    match: async (url: string) => files.get(url)?.clone(),
    put: vi.fn(async (url: string, response: Response) => void files.set(url, response)),
    delete: async (url: string) => files.delete(url),
  };
  vi.stubGlobal("caches", { open: async () => cache });
  return { files, cache };
}

let online: boolean;
let type: string;
const fetched = vi.fn();
let device: ReturnType<typeof fakeCaches>;
beforeEach(() => {
  online = true;
  type = "audio/mpeg";
  fetched.mockReset();
  device = fakeCaches();
  vi.stubGlobal("fetch", async (url: string) => {
    fetched(url);
    if (!online) throw new TypeError("offline");
    return new Response("sound", { headers: { "content-type": type } });
  });
});

const url = clipUrl("abdul_basit", 112, 1);

test("a recitation that was played is kept, and plays without a connection", async () => {
  const library = new Library();
  await library.load(url);
  await vi.waitFor(() => expect(device.files.has(url)).toBe(true));
  online = false;
  const again = new Library(); // the app opened later
  expect((await again.load(url)).byteLength).toBe(5);
  expect(fetched).toHaveBeenCalledOnce();
});

test("saving fetches both voices, and only what is missing", async () => {
  const library = new Library();
  await library.save(112, 1, 2, VOICES);
  expect(fetched).toHaveBeenCalledTimes(4);
  await library.save(112, 1, 3, VOICES);
  expect(fetched).toHaveBeenCalledTimes(6);
  const { saved, saving, error } = library.store.get();
  expect(savedAyat(saved, 112, 1, 4, VOICES)).toBe(3);
  expect([saving, error]).toEqual([null, ""]);
});

test("what is on the device is known when the app opens", async () => {
  await new Library().save(112, 1, 2, VOICES);
  const library = new Library();
  await vi.waitFor(() => expect(savedAyat(library.store.get().saved, 112, 1, 4, VOICES)).toBe(2));
});

test("removing a surah leaves the others", async () => {
  const library = new Library();
  await library.save(112, 1, 1, VOICES);
  await library.save(114, 1, 1, VOICES);
  await library.remove(112);
  expect([...device.files.keys()].every((u) => u.includes("/114001"))).toBe(true);
  expect(savedAyat(library.store.get().saved, 112, 1, 4, VOICES)).toBe(0);
  expect(savedAyat(library.store.get().saved, 114, 1, 6, VOICES)).toBe(1);
});

test("a full device is explained when saving, and does not stop playing", async () => {
  device.cache.put.mockRejectedValue(new DOMException("full", "QuotaExceededError"));
  const library = new Library();
  expect((await library.load(url)).byteLength).toBe(5);
  await library.save(112, 1, 4, VOICES);
  expect(library.store.get().error).toMatch(/not enough space/i);
  expect(library.store.get().saving).toBeNull();
});

test("stopping keeps what has arrived and reports no error", async () => {
  const library = new Library();
  device.cache.put.mockImplementation(async (u, response) => {
    device.files.set(u, response);
    library.stop();
  });
  await library.save(112, 1, 4, VOICES);
  const { saving, error, saved } = library.store.get();
  expect([saving, error]).toEqual([null, ""]);
  expect(saved.size).toBeGreaterThan(0);
  expect(saved.size).toBeLessThan(8);
});

test("without storage, as on plain http, the recitation still plays", async () => {
  vi.stubGlobal("caches", undefined);
  const library = new Library();
  expect((await library.load(url)).byteLength).toBe(5);
  expect(library.store.get().available).toBe(false);
});

test("the size is estimated from the timings", () => {
  // Real sizes of 2:282 together: 9.4 MB.
  const timings = { abdul_basit: [[0, 1, 0, 166100]], husary: [[0, 1, 0, 333810]] };
  expect(estimateBytes(timings, 1, 1, VOICES) / 1e6).toBeCloseTo(9.4, 0);
  expect(estimateBytes({ abdul_basit: [[]], husary: [[]] }, 1, 1, VOICES)).toBeLessThan(1e5);
});

test("a page sent instead of a recitation is not kept", async () => {
  type = "text/html";
  vi.useFakeTimers(); // it waits between attempts
  try {
    const library = new Library();
    const failure = expect(library.load(url)).rejects.toThrow(/could not be downloaded/);
    await vi.runAllTimersAsync();
    await failure;
    expect(device.files.size).toBe(0);
    type = "audio/mpeg";
    expect((await library.load(url)).byteLength).toBe(5);
  } finally {
    vi.useRealTimers();
  }
});

test("a damaged recitation can be forgotten", async () => {
  const library = new Library();
  await library.save(112, 1, 1, VOICES);
  await library.forget(url);
  expect(device.files.has(url)).toBe(false);
  expect(savedAyat(library.store.get().saved, 112, 1, 1, VOICES)).toBe(0);
});

test("with one reciter only that voice is saved and counted", async () => {
  const library = new Library();
  await library.save(112, 1, 2, ["husary"]);
  expect(fetched.mock.calls.every(([u]) => u.includes("Husary"))).toBe(true);
  expect(fetched).toHaveBeenCalledTimes(2);
  const { saved } = library.store.get();
  expect(savedAyat(saved, 112, 1, 4, ["husary"])).toBe(2);
  expect(savedAyat(saved, 112, 1, 4, VOICES)).toBe(0);
  const timings = { abdul_basit: [[0, 1, 0, 166100]], husary: [[0, 1, 0, 333810]] };
  expect(estimateBytes(timings, 1, 1, ["husary"]) / 1e6).toBeCloseTo(5.4, 0);
});
