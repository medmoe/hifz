import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, given, ME, memorized, test } from "./fixtures";
import { startSite } from "./server";

test.use({ serviceWorkers: "allow" });

const alone = (settings: object = {}, progress = {}) => ({
  "hifz.profiles": { list: [ME] },
  "hifz.settings.me": { surah: 112, first: 1, count: 1, repeats: 2, ...settings },
  "hifz.progress.me": progress,
});

const ready = (page: Page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
const checkForUpdate = (page: Page) =>
  page.evaluate(async () => {
    const registration = (await navigator.serviceWorker.getRegistration())!;
    await registration.update().catch(() => {});
  });

let site: Awaited<ReturnType<typeof startSite>>;
test.beforeEach(async () => void (site = await startSite()));
test.afterEach(() => site.stop());

test("without a connection the app opens, shows the text and plays what was saved", async ({ page }) => {
  test.setTimeout(45_000); // many steps, slow when the computer is busy
  await given(page, alone());
  await page.goto(`${site.url}#surah`);
  await ready(page);
  await page.getByRole("button", { name: /Listen offline/ }).click();
  await page.getByRole("button", { name: /Save for offline/ }).click();
  await expect(page.getByRole("dialog")).toContainText("play without a connection");
  await page.getByRole("button", { name: "Close" }).click();

  await site.stop();
  await page.route("https://everyayah.com/**", (route) => route.abort());
  await page.reload();
  await expect(page.locator(".quran p").last()).toContainText("قُلْ");
  await expect(page.getByRole("button", { name: /Listen offline/ })).toContainText("On this device");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".status")).toContainText("Al-Husary", { timeout: 8000 });
  // A surah never opened before has its text too.
  await page.getByRole("combobox", { name: "Surah" }).selectOption("36");
  await expect(page.locator(".quran p").last()).toContainText("يسٓ");
});

test("saved recitations can be removed", async ({ page }) => {
  await given(page, alone());
  await page.goto(`${site.url}#surah`);
  await page.getByRole("button", { name: /Listen offline/ }).click();
  await page.getByRole("button", { name: /Save for offline/ }).click();
  await page.getByRole("button", { name: "Remove from this device" }).click();
  await expect(page.getByRole("button", { name: /Save for offline/ })).toBeVisible();
});

test("solo mode opens without a connection once it has been used", async ({ page }) => {
  test.skip(!existsSync("dist-e2e/asr"), "needs node scripts/fetch_asr.mjs");
  test.setTimeout(60_000); // the real speech model, 34 MB
  await given(page, alone());
  await page.goto(site.url);
  await ready(page);
  await page.goto(`${site.url}#solo`);
  const start = page.getByRole("button", { name: "Start reciting" });
  await expect(start).toBeEnabled({ timeout: 25_000 });
  await site.stop();
  await page.reload();
  await expect(start).toBeEnabled({ timeout: 25_000 });
});

test("a new version waits until the user asks for it", async ({ page }) => {
  await given(page, alone({}, { "112:1": memorized() }));
  await page.goto(site.url);
  await ready(page);
  await site.publish();
  await checkForUpdate(page);
  const update = page.getByRole("button", { name: "Update now" });
  await expect(update).toBeVisible();
  await expect(page).toHaveTitle("Hifz");
  await update.click();
  await expect(page).toHaveTitle("New Hifz");
  await expect(update).toBeHidden();
  await expect(page.getByText(/^1 ayah memorized$/)).toBeVisible();
});

test("a half-published version is not taken, and the app still opens offline", async ({ page }) => {
  await given(page, alone());
  await page.goto(site.url);
  await ready(page);
  await site.publish({ stale: true });
  await checkForUpdate(page);
  await site.stop();
  await page.reload();
  await expect(page.getByRole("heading", { name: "My treasure" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Update now" })).toBeHidden();
});

test("the app can be installed", async ({ page }) => {
  await page.goto(site.url);
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await page.request.get(new URL(href!, site.url).href)).json();
  expect(manifest).toMatchObject({ name: "Hifz", display: "standalone" });
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const src of [apple!, ...manifest.icons.map((i: { src: string }) => i.src)]) {
    expect((await page.request.get(new URL(src, site.url).href)).ok()).toBe(true);
  }
});

test("iPhone users are told how to install, and can take their progress along", async ({ page, isMobile }, info) => {
  test.skip(!isMobile || info.project.name !== "iphone");
  await page.addInitScript(() => {
    const clipboard = {
      writeText: async (text: string) => localStorage.setItem("test.clipboard", text),
      readText: async () => localStorage.getItem("test.clipboard") ?? "",
    };
    Object.defineProperty(navigator, "clipboard", { value: clipboard });
    // Installed or not, as the test wishes.
    Object.defineProperty(navigator, "standalone", {
      get: () => localStorage.getItem("test.installed") === "1",
    });
  });
  await given(page, alone({}, { "112:1": memorized() }));
  await page.goto(site.url);
  await page.getByRole("button", { name: /Home Screen/ }).click();
  await page.getByRole("button", { name: "Copy my progress" }).click();
  await expect(page.getByText(/^Copied/)).toBeVisible();

  // The installed app starts with empty storage.
  await page.evaluate(() => {
    const text = localStorage.getItem("test.clipboard")!;
    localStorage.clear();
    for (const [key, value] of [["clipboard", text], ["installed", "1"], ["seeded", "1"]]) {
      localStorage.setItem(`test.${key}`, value);
    }
  });
  await page.reload();
  await expect(page.getByRole("button", { name: /Home Screen/ })).toBeHidden();
  await page.getByRole("button", { name: "Paste my progress" }).click();
  await page.getByRole("button", { name: "Bring it here" }).click();
  await expect(page.getByText(/^1 ayah memorized$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Paste my progress" })).toBeHidden();
});
