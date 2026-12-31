import { expect, given, ME, memorized, test } from "./fixtures";

const alone = (settings: object, progress = {}) => ({
  "hifz.profiles": { list: [ME] },
  "hifz.settings.me": { surah: 112, first: 1, count: 4, repeats: 2, ...settings },
  "hifz.progress.me": progress,
});

test("a session plays through every ayah and pass, with my turn at the end", async ({ page }) => {
  await given(page, alone({ count: 2 }));
  await page.goto("/#surah");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const status = page.locator(".status");
  for (const line of [
    /Ayah 1 · Abdul Basit.*Pass 1 of 2/,
    /Ayah 1 · Al-Husary/,
    /Ayah 2 · Abdul Basit/,
    /Ayah 1 · Abdul Basit.*Pass 2 of 2/,
    /Ayah 1 · Your turn/,
    /Session complete/,
  ]) {
    await expect(status).toHaveText(line, { timeout: 8000 });
  }
});

test("the reciter follows the ayah arrows, and stops outside the session", async ({ page }) => {
  await given(page, alone({ first: 2, count: 3 }));
  await page.goto("/#surah");
  const status = page.locator(".status");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(status).toContainText("Ayah 2");
  await page.getByRole("button", { name: "Show next ayah" }).click();
  await expect(status).toContainText("Ayah 3");
  await page.getByRole("button", { name: "Show previous ayah" }).click();
  await expect(status).toContainText("Ayah 2");
  await page.getByRole("button", { name: "Show previous ayah" }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Ayah 1/ })).toBeVisible();
});

test("completing a surah celebrates and completes its gem", async ({ page }) => {
  const done = { "112:1": memorized(), "112:2": memorized(), "112:3": memorized() };
  await given(page, alone({ first: 4, count: 1 }, done));
  await page.goto("/#surah");
  await page.getByRole("button", { name: "I know it!" }).click();
  await page.getByRole("button", { name: "See my treasure" }).click();
  await expect(page.getByRole("button", { name: /Al-Ikhlaas.*Complete/ })).toBeVisible();
});

test("a dusty gem can be polished", async ({ page }) => {
  await given(page, alone({ surah: 1 }, { "112:2": memorized(9) }));
  await page.goto("/");
  await page.getByRole("button", { name: /Al-Ikhlaas.*to polish/ }).click();
  await expect(page.getByRole("heading", { name: /Ayah 2.*time to polish/ })).toBeVisible();
  await page.getByRole("button", { name: "I still know it!" }).click();
  await expect(page.getByRole("heading", { name: /polish in 14 days/ })).toBeVisible();
});

test("settings can change while playing", async ({ page }) => {
  await given(page, alone({ count: 3 }));
  await page.goto("/#surah");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".status")).toContainText("Pass 1 of 2");
  await page.getByRole("button", { name: /Change/ }).click();
  await page.getByRole("button", { name: "Repeat the range: more" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".status")).toContainText("Pass 2 of 3", { timeout: 12_000 });
});

test("losing the connection is explained, and play tries again", async ({ page }) => {
  await given(page, alone({ count: 1 }));
  let offline = true;
  await page.route("https://everyayah.com/**", (route) =>
    offline ? route.abort() : route.fallback(),
  );
  await page.goto("/#surah");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".status")).toContainText("could not be downloaded", { timeout: 9000 });
  offline = false;
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".status")).toContainText("Abdul Basit");
});

test("every surah opens with its text", async ({ page }) => {
  test.setTimeout(60_000);
  await given(page, alone({}));
  await page.goto("/#surah");
  const surah = page.getByRole("combobox", { name: "Surah" });
  for (let number = 1; number <= 114; number++) {
    await surah.selectOption(String(number));
    await expect(page.locator(".quran p").last()).toHaveText(/\S/);
  }
});

test("the treasure is grouped by juz and fits the width of the screen", async ({ page }) => {
  await given(page, alone({}));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Juz/ })).toHaveCount(28);
  await expect(page.getByRole("heading", { name: /Juz 4-5 ?0 of 1 gem$/ })).toBeVisible();
  // Phones widen the whole page when anything sticks out.
  const width = await page.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth));
  expect(width).toBe(page.viewportSize()!.width);
});
