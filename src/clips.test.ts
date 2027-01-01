import { beforeEach, expect, test, vi } from "vitest";
import { Clips } from "./clips";
import { library } from "./library";
import { decode } from "./track";

vi.mock("./library", () => ({ library: { load: vi.fn(), forget: vi.fn() } }));
vi.mock("./track", async (original) => ({ ...(await original<object>()), decode: vi.fn() }));

const SOUND = new Int16Array(3);
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(library.load).mockImplementation(async () => new ArrayBuffer(5));
});

test("a damaged recitation on the device is fetched again", async () => {
  vi.mocked(decode).mockRejectedValueOnce(new Error("damaged")).mockResolvedValue(SOUND);
  expect(await new Clips().get("husary", 112, 1)).toBe(SOUND);
  expect(library.forget).toHaveBeenCalledOnce();
  expect(library.load).toHaveBeenCalledTimes(2);
});

test("a recitation damaged at the source is explained, and not kept", async () => {
  vi.mocked(decode).mockRejectedValue(new Error("EncodingError"));
  await expect(new Clips().get("husary", 112, 1)).rejects.toThrow(/recitation is damaged/);
  expect(library.load).toHaveBeenCalledTimes(2);
  expect(library.forget).toHaveBeenCalledTimes(2);
});
