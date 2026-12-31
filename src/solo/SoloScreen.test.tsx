// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { withRecited, type Progress } from "../progress";
import { DEFAULTS } from "../session";
import { CONGRATULATIONS_SECONDS, congratulations } from "./congratulations";
import type { Handlers, Listener } from "./listener";
import { CERTAIN, SETTLED } from "./recitation";
import SoloScreen from "./SoloScreen";

vi.mock("./congratulations", async (original) => ({
  ...(await original<typeof import("./congratulations")>()),
  congratulations: { unlock: vi.fn(), play: vi.fn(), stop: vi.fn() },
}));

const TEXT = `112|1|بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ
112|2|ٱللَّهُ ٱلصَّمَدُ
112|3|لَمْ يَلِدْ وَلَمْ يُولَدْ
112|4|وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ`;

let on: Handlers;
let listener: { [K in keyof Listener]: ReturnType<typeof vi.fn> };
const createListener = vi.fn((handlers: Handlers) => {
  on = handlers;
  return listener as unknown as Listener;
});
const onRecited = vi.fn();
const onBack = vi.fn();
const onHome = vi.fn();

function Harness({ count, initial }: { count: number; initial: Progress }) {
  const [progress, setProgress] = useState(initial);
  return (
    <SoloScreen
      settings={{ ...DEFAULTS, surah: 112, first: 1, count }}
      progress={progress}
      now={0}
      createListener={createListener}
      onRecited={(ayat) => {
        onRecited(ayat);
        setProgress((p) => withRecited(p, ayat.map((a) => `112:${a}`), 0));
      }}
      onBack={onBack}
      onHome={onHome}
    />
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", async () => new Response(TEXT));
  vi.stubGlobal("isSecureContext", true);
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  listener = { start: vi.fn(async () => {}), stop: vi.fn(), close: vi.fn() };
  vi.clearAllMocks();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const line = (ayah: number) => within(screen.getByRole("group", { name: `Ayah ${ayah}` }));

async function open(count = 2, initial: Progress = {}) {
  const view = render(<Harness count={count} initial={initial} />);
  act(() => on.onReady({ seconds: 1, build: "tinyasr" }));
  await screen.findByRole("group", { name: "Ayah 1" });
  return view;
}
const start = async (name: string | RegExp = "Start reciting") =>
  userEvent.click(await button(name));
const hear = (text: string, reports = SETTLED) =>
  act(() => {
    const words = text.split(" ");
    for (let i = 0; i < reports; i++) on.onWords({ words, speed: 2, delay: 0 });
  });
const finish = (text: string) => act(() => on.onDone(text.split(" ")));

test("reciting is possible once the recognizer is loaded", async () => {
  render(<Harness count={2} initial={{}} />);
  act(() => on.onProgress(0.42));
  expect(await button(/42%/)).toBeDisabled();
  act(() => on.onReady({ seconds: 1, build: "tinyasr" }));
  await start();
  expect(listener.start).toHaveBeenCalledOnce();
  expect(await button("Stop")).toBeEnabled();
});

test("the text is hidden, words appear as they are heard, and ayat are marked", async () => {
  await open();
  expect(screen.queryByText("قُلْ")).toBeNull();
  await start();
  hear("قل هو");
  expect(line(1).getByText("قُلْ")).toBeVisible();
  expect(screen.queryByText("أَحَدٌ")).toBeNull();
  expect(onRecited).not.toHaveBeenCalled();
  hear("قل هو الله أحد");
  expect(onRecited).toHaveBeenCalledExactlyOnceWith([1]);
  expect(screen.getByRole("img", { name: /1 of 4 ayat memorized/ })).toBeVisible();
});

test("the end of the range stops the microphone", async () => {
  await open();
  await start();
  hear("قل هو الله أحد الله الصمد");
  expect(onRecited.mock.calls.flat(2)).toEqual([1, 2]);
  expect(listener.stop).toHaveBeenCalledOnce();
  finish("قل هو الله أحد الله الصمد");
  expect(screen.getByRole("status")).toHaveTextContent(/2 of 2/);
  await start("Recite again");
  expect(screen.queryByText("قُلْ")).toBeNull();
});

test("a missed word gets a gentle try again, and the ayah is not marked", async () => {
  await open();
  await start();
  hear("قل هو أحد", CERTAIN);
  expect(screen.getByRole("status")).toHaveTextContent(/Try again/);
  expect(line(1).queryByText("ٱللَّهُ")).toBeNull(); // not given away
  hear("قل هو أحد الله الصمد", CERTAIN);
  hear("قل هو أحد الله الصمد");
  finish("قل هو أحد الله الصمد");
  expect(onRecited.mock.calls.flat(2)).toEqual([2]);
  await start("Try ayah 1 again");
  hear("قل هو الله أحد");
  expect(onRecited.mock.calls.flat(2)).toEqual([2, 1]);
});

test("looking at the text means the ayah does not count until it is hidden again", async () => {
  await open();
  await start();
  await userEvent.click(await button("Show ayah 1"));
  expect(line(1).getByText("أَحَدٌ")).toBeVisible();
  expect(line(1).getByText("قُلْ")).toBeVisible();
  await userEvent.click(await button(/Hide it/));
  expect(screen.queryByText("أَحَدٌ")).toBeNull();
  hear("قل هو الله أحد");
  expect(onRecited).toHaveBeenCalledWith([1]);
  cleanup();
  onRecited.mockClear();
  await open();
  await start();
  await userEvent.click(await button("Show ayah 1"));
  hear("قل هو الله أحد");
  expect(onRecited).not.toHaveBeenCalled();
});

test("after stopping it goes on at the same ayah", async () => {
  await open(4);
  await start();
  hear("قل هو الله أحد");
  await userEvent.click(await button("Stop"));
  finish("قل هو الله أحد");
  await start("Go on from ayah 2");
  hear("الله الصمد");
  expect(onRecited.mock.calls.flat(2)).toEqual([1, 2]);
});

const ALL = "قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن له كفوا أحد";
const COMPLETE = withRecited({}, ["112:1", "112:2", "112:3", "112:4"], 0);
const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));
const dialog = () => screen.queryByRole("dialog", { name: "Masha'Allah!" });

test("reciting the whole surah is congratulated with sound, then the dashboard opens", async () => {
  await open(4);
  await start();
  // Phones only allow sound that was prepared during a tap.
  expect(congratulations.unlock).toHaveBeenCalledOnce();
  vi.useFakeTimers();
  hear(ALL);
  expect(dialog()).toBeNull(); // the microphone is still on
  expect(congratulations.play).not.toHaveBeenCalled();
  finish(ALL);
  expect(dialog()).toBeVisible();
  expect(congratulations.play).toHaveBeenCalledOnce();
  wait(CONGRATULATIONS_SECONDS + 1); // a slow phone may start it late
  expect(onHome).not.toHaveBeenCalled();
  const [ended] = vi.mocked(congratulations.play).mock.calls[0];
  act(() => ended());
  expect(onHome).toHaveBeenCalledOnce();
});

test("the dashboard also opens when the phone does not play the melody", async () => {
  await open(4);
  await start();
  vi.useFakeTimers();
  hear(ALL);
  finish(ALL);
  wait(CONGRATULATIONS_SECONDS + 5);
  expect(onHome).toHaveBeenCalledOnce();
});

test("a surah that was complete before is congratulated each time it is recited", async () => {
  await open(4, COMPLETE);
  await start();
  hear(ALL);
  finish(ALL);
  expect(dialog()).toBeVisible();
  expect(dialog()).toHaveTextContent(/recited all of Al-Ikhlaas from memory/);
  expect(congratulations.play).toHaveBeenCalledOnce();
});

test("closing the congratulations ends the sound and stays, and it can be won again", async () => {
  await open(4);
  await start();
  hear(ALL);
  finish(ALL);
  vi.useFakeTimers();
  act(() => void dialog()!.dispatchEvent(new Event("close")));
  expect(dialog()).toBeNull();
  expect(congratulations.stop).toHaveBeenCalled();
  wait(60);
  expect(onHome).not.toHaveBeenCalled();
  vi.useRealTimers();
  await start("Recite again");
  await userEvent.click(await button("Stop"));
  finish("قل");
  expect(dialog()).toBeNull();
  await start(/Try ayah 1 again|Start reciting/);
  hear(ALL);
  finish(ALL);
  expect(dialog()).toBeVisible();
});

test("part of a surah, or one with a missed word, is not congratulated", async () => {
  await open(2, COMPLETE);
  await start();
  hear("قل هو الله أحد الله الصمد");
  finish("قل هو الله أحد الله الصمد");
  expect(dialog()).toBeNull();
  cleanup();
  await open(4, COMPLETE);
  await start();
  const missed = ALL.replace("هو ", "");
  hear(missed, CERTAIN);
  hear(missed);
  finish(missed);
  expect(dialog()).toBeNull();
  expect(congratulations.play).not.toHaveBeenCalled();
});

test("a refused microphone is explained and can be tried again", async () => {
  await open();
  listener.start.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
  await start();
  expect(await screen.findByRole("alert")).toHaveTextContent(/microphone is not allowed/i);
  await start();
  expect(await button("Stop")).toBeEnabled();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("when recognition fails the microphone is closed, and it can be loaded again", async () => {
  await open();
  await start();
  act(() => on.onError("It broke."));
  expect(screen.getByRole("alert")).toHaveTextContent("It broke.");
  expect(listener.close).toHaveBeenCalledOnce();
  await userEvent.click(await button("Try again"));
  expect(createListener).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("leaving the app or the screen stops the microphone", async () => {
  const { unmount } = await open();
  await start();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  hidden.mockRestore();
  expect(listener.stop).toHaveBeenCalledOnce();
  unmount();
  expect(listener.close).toHaveBeenCalledOnce();
});

test("without a secure connection it offers the way there, progress included", async () => {
  vi.stubGlobal("isSecureContext", false);
  render(<Harness count={2} initial={{}} />);
  const link = await screen.findByRole("link", { name: /with my progress/i });
  expect(link).toHaveAttribute("href", expect.stringMatching(/^https:.*#carry=/));
  expect(createListener).not.toHaveBeenCalled();
});

test("it says what is checked and where the voice goes", async () => {
  await open();
  expect(screen.getByText(/not vowels or tajweed/)).toBeVisible();
  expect(screen.getByText(/voice stays on this device/)).toBeVisible();
});
