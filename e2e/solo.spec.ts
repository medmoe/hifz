import { type Page } from "@playwright/test";
import { expect, given, ME, memorized, test } from "./fixtures";

const alone = (settings: object, progress = {}) => ({
  "hifz.profiles": { list: [ME] },
  "hifz.settings.me": { surah: 112, first: 1, count: 4, repeats: 2, ...settings },
  "hifz.progress.me": progress,
});

/** A silent microphone, and a recognizer that hears what the test says. */
async function fakeRecognizer(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    MediaDevices.prototype.getUserMedia = async () => {
      const { stream } = new AudioContext().createMediaStreamDestination();
      w.microphone = stream.getTracks()[0];
      return stream;
    };
    let words: string[] = [];
    w.Worker = class {
      onmessage: (e: { data: unknown }) => void = () => {};
      constructor() {
        w.say = (text: string) => {
          for (const word of text.split(" ")) {
            words = [...words, word];
            this.onmessage({ data: { type: "words", words, heardMs: 1, workMs: 1 } });
          }
          for (let i = 0; i < 10; i++) {
            this.onmessage({ data: { type: "words", words, heardMs: 1, workMs: 1 } });
          }
        };
      }
      postMessage({ type }: { type: string }) {
        const reply = (data: unknown) => setTimeout(() => this.onmessage({ data }));
        if (type === "load") reply({ type: "ready", seconds: 1, build: "fake" });
        if (type === "start") words = [];
        if (type === "finish") reply({ type: "done", words });
      }
      terminate() {}
    };
  });
}
const say = (page: Page, text: string) =>
  page.evaluate((t) => (window as unknown as { say(t: string): void }).say(t), text);
const microphone = (page: Page) =>
  page.evaluate(() => (window as unknown as { microphone: MediaStreamTrack }).microphone.readyState);

const ALL = ["قل هو الله أحد", "الله الصمد", "لم يلد ولم يولد", "ولم يكن له كفوا أحد"];

test("reciting from memory colours the tiles, and is kept", async ({ page }) => {
  await fakeRecognizer(page);
  await given(page, alone({}));
  await page.goto("/#surah");
  await page.getByRole("button", { name: /Recite from memory/ }).click();
  await page.getByRole("button", { name: "Start reciting" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  const first = page.getByRole("group", { name: "Ayah 1" });
  await expect(first).not.toContainText("قُلْ");
  await say(page, ALL[0]);
  await expect(first).toContainText("قُلْ");
  await expect(page.getByRole("img", { name: /1 of 4 ayat/ })).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect.poll(() => microphone(page)).toBe("ended");
  await page.getByRole("button", { name: "Back to the surah" }).click();
  await expect(page.getByText("1 of 4 ayat memorized")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 of 4 ayat memorized")).toBeVisible();
  await page.getByRole("button", { name: "Not memorized after all" }).click();
  await expect(page.getByText("0 of 4 ayat memorized")).toBeVisible();
});

test("reciting the whole surah wins its gem", async ({ page }) => {
  await fakeRecognizer(page);
  await given(page, alone({}));
  await page.goto("/#solo");
  await page.getByRole("button", { name: "Start reciting" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await say(page, ALL.join(" "));
  await page.getByRole("button", { name: "See my treasure" }).click();
  await expect(page.getByRole("button", { name: /Al-Ikhlaas.*Complete/ })).toBeVisible();
  expect(await microphone(page)).toBe("ended");
});

test("reciting the whole surah plays a sound, then opens the dashboard by itself", async ({ page }) => {
  await fakeRecognizer(page);
  await page.addInitScript(() => {
    const w = window as unknown as { ended: number[] };
    w.ended = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener("ended", () => w.ended.push(this.duration), { once: true });
      return play.call(this);
    };
  });
  await given(page, alone({}));
  await page.goto("/#solo");
  await page.getByRole("button", { name: "Start reciting" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await say(page, ALL.join(" "));
  await expect(page.getByRole("dialog", { name: "Masha'Allah!" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Al-Ikhlaas.*Complete/ })).toBeVisible({
    timeout: 10_000,
  });
  const ended = await page.evaluate(() => (window as unknown as { ended: number[] }).ended);
  expect(Math.max(...ended)).toBeGreaterThan(3); // the melody, played to its end
});

test("choosing a surah selects all its ayat, and even the longest can be recited", async ({ page }) => {
  test.setTimeout(45_000); // 286 ayat, slow when the computer is busy
  await fakeRecognizer(page);
  await given(page, alone({ count: 2 }));
  await page.goto("/#surah");
  await page.getByRole("combobox").selectOption("2");
  await page.getByRole("button", { name: /Recite from memory/ }).click();
  await expect(page.getByRole("heading", { name: /ayat 1 to 286/ })).toBeVisible();
  await page.getByRole("button", { name: "Start reciting" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await say(page, "الم ذلك الكتاب لا ريب فيه هدى للمتقين");
  await expect(page.getByRole("img", { name: /2 of 286 ayat/ })).toBeVisible();
  // The dashboard opens a surah in the same way.
  await page.goto("/#");
  await page.getByRole("button", { name: /^An-Naas/ }).click();
  await page.getByRole("button", { name: /Recite from memory/ }).click();
  await expect(page.getByRole("heading", { name: /ayat 1 to 6/ })).toBeVisible();
});

test("reciting from memory polishes a faded tile", async ({ page }) => {
  await fakeRecognizer(page);
  await given(page, alone({ first: 2, count: 1 }, { "112:2": memorized(9) }));
  await page.goto("/#solo");
  await page.getByRole("button", { name: "Start reciting" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await say(page, ALL[1]);
  await page.getByRole("button", { name: "Back to the surah" }).click();
  await expect(page.getByRole("heading", { name: /polish in 14 days/ })).toBeVisible();
});

test("the reciter falls silent when solo mode opens", async ({ page }) => {
  await fakeRecognizer(page);
  await given(page, alone({}));
  await page.goto("/#surah");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.getByRole("button", { name: /Recite from memory/ }).click();
  await expect(page.getByRole("button", { name: "Start reciting" })).toBeVisible();
  expect(await page.evaluate(() => document.querySelector("audio")!.paused)).toBe(true);
  await page.getByRole("button", { name: "Back to the surah" }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});

test("the main button stays on the screen, and the word being recited too", async ({ page }) => {
  await fakeRecognizer(page);
  await given(page, alone({ surah: 78, count: 40 }));
  await page.goto("/#solo");
  await page.getByRole("button", { name: "Start reciting" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeInViewport();
  const words = "عم يتساءلون عن النبإ العظيم الذي هم فيه مختلفون كلا سيعلمون ثم كلا سيعلمون";
  for (const word of words.split(" ")) await say(page, word);
  await expect(page.getByRole("img", { name: /5 of 40 ayat/ })).toBeInViewport();
  await expect(page.locator("[data-latest]")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Stop" })).toBeInViewport();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(wide).toBe(false);
});

test("progress can be brought along to the secure address", async ({ page }) => {
  await given(page, alone({ surah: 114, count: 6 }, { "112:1": memorized() }));
  await page.addInitScript(() => Object.defineProperty(window, "isSecureContext", { value: false }));
  await page.goto("/#solo");
  const link = page.getByRole("link", { name: "Go there with my progress" });
  const carried = new URL((await link.getAttribute("href"))!).hash;
  // Another browser, where the app has never been opened.
  const other = await page.context().browser()!.newContext();
  const there = await other.newPage();
  await there.goto(new URL(`/${carried}`, page.url()).href);
  await there.getByRole("button", { name: "Bring it here" }).click();
  await expect(there.getByText(/^1 ayah memorized$/)).toBeVisible();
  await expect(there.getByRole("button", { name: /Change person: Yusuf/ })).toBeVisible();
  expect(there.url()).not.toContain("carry");
  await there.reload();
  await expect(there.getByText(/^1 ayah memorized$/)).toBeVisible();
  await other.close();
});

test("progress from a link is not taken without asking", async ({ page }) => {
  const person = { profile: { id: "x", name: "Someone", color: 1 }, progress: {}, settings: null };
  const data = Buffer.from(JSON.stringify({ people: [person] })).toString("base64url");
  await given(page, alone({}, { "112:1": memorized() }));
  await page.goto(`/#carry=${data}`);
  await expect(page.getByText(/Someone/)).toBeVisible();
  await page.getByRole("button", { name: "No, thank you" }).click();
  await expect(page.getByText(/^1 ayah memorized$/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /Change person: Yusuf/ })).toBeVisible();
});
