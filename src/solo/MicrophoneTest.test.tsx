// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Handlers, Listener } from "./listener";
import MicrophoneTest from "./MicrophoneTest";

let on: Handlers;
let listener: { [K in keyof Listener]: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.stubGlobal("fetch", async () => new Response("112|1|بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ\n112|2|ٱللَّهُ ٱلصَّمَدُ\n"));
  listener = { start: vi.fn(async () => {}), stop: vi.fn(), close: vi.fn() };
  render(
    <MicrophoneTest
      createListener={(handlers) => {
        on = handlers;
        return listener as unknown as Listener;
      }}
    />,
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ready = () => act(() => on.onReady({ seconds: 3.2, build: "tinyasr" }));
const hear = (text: string, delay = 0.4) =>
  act(() => on.onWords({ words: text.split(" "), speed: 2.5, delay }));
const recite = async () => {
  ready();
  await userEvent.click(await screen.findByRole("button", { name: "Start reciting" }));
};

test("reciting is possible once the recognizer is loaded", async () => {
  expect(screen.getByRole("button", { name: /Getting ready/ })).toBeDisabled();
  act(() => on.onProgress(0.42));
  expect(screen.getByRole("button", { name: /42%/ })).toBeDisabled();
  await recite();
  expect(listener.start).toHaveBeenCalledOnce();
});

test("words are hidden until they are heard", async () => {
  await recite();
  expect(screen.queryByText("قُلْ")).toBeNull();
  hear("قل هو");
  expect(screen.getByText("قُلْ")).toBeVisible();
  expect(screen.queryByText("أَحَدٌ")).toBeNull();
});

test("the last word ends the recitation and shows the report", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await recite();
  hear("قل هو الله أحد الله الصمد", 1.3);
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(listener.stop).toHaveBeenCalledOnce();
  act(() => on.onDone(["قل", "هو", "الله", "أحد", "الله", "الصمد"]));
  expect(screen.getByText("6 of 6 words heard")).toBeVisible();
  expect(screen.getByText(/Longest delay: 1.3 s/)).toBeVisible();
  vi.useRealTimers();
});

test("a skipped word is pointed out gently after stopping", async () => {
  await recite();
  hear("قل هو أحد الله الصمد");
  await userEvent.click(screen.getByRole("button", { name: "Stop" }));
  act(() => on.onDone("قل هو أحد الله الصمد".split(" ")));
  expect(screen.getByText("5 of 6 words heard")).toBeVisible();
  expect(screen.getAllByText("ٱللَّهُ")[0]).toHaveClass("missed");
});

test("a refused microphone is explained", async () => {
  listener.start.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
  await recite();
  expect(await screen.findByRole("alert")).toHaveTextContent(/microphone/i);
  expect(screen.getByRole("button", { name: "Start reciting" })).toBeEnabled();
});
