import type { Page } from "@playwright/test";
import { expect, given, ME, memorized, test } from "./fixtures";

// With SHOTS=<folder> the android run also takes pictures of every screen.
const SHOTS = process.env.SHOTS;

/** Nothing may stick out on a narrow phone. */
async function fits(page: Page, name: string) {
  const info = test.info();
  if (SHOTS && info.project.name === "android") {
    await page.screenshot({ path: `${SHOTS}/${info.title.split(" ")[0]}-${name}.png` });
  }
  const outside = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return [...document.querySelectorAll("h1, h2, p, button, label, select, input, small, strong")]
      .filter((e) => !e.closest(".visually-hidden") && (e as HTMLElement).checkVisibility())
      .filter((e) => {
        const { left, right } = e.getBoundingClientRect();
        return left < -1 || right > width + 1;
      })
      .map((e) => e.outerHTML.slice(0, 120));
  });
  expect(outside, name).toEqual([]);
}

const WORDS = {
  ar: {
    dir: "rtl",
    treasure: "كنزي",
    surah: /الناس/,
    know: "حفظتها!",
    tally: "الآيات المحفوظة: 2 من 6",
    change: "تغيير",
    offline: /^الاستماع دون اتصال/,
    close: "إغلاق",
    account: /على جميع أجهزتك/,
    next: "عرض الآية التالية",
    person: /تغيير الشخص/,
    edit: /^تعديل .*Yusuf/,
  },
  fr: {
    dir: "ltr",
    treasure: "Mon trésor",
    surah: /An-Nas /,
    know: "Je le sais\u00a0!",
    tally: "2 versets sur 6 mémorisés",
    change: "Changer",
    offline: /^Écouter hors connexion/,
    close: "Fermer",
    account: /sur tous tes appareils/,
    next: "Afficher le verset suivant",
    person: /Changer de personne/,
    edit: "Modifier Yusuf",
  },
};

for (const [lang, t] of Object.entries(WORDS)) {
  test.describe(`a phone set to ${lang}`, () => {
    test.use({ locale: lang === "ar" ? "ar-DZ" : "fr-FR", viewport: { width: 320, height: 640 } });

    const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
    test.beforeEach(({ page }) =>
      given(page, {
        "hifz.profiles": { list: [ME] },
        "hifz.progress.me": { "114:1": memorized(), "112:1": memorized(10) },
      }),
    );

    test(`${lang} on the dashboard`, async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: t.treasure })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("html")).toHaveAttribute("dir", t.dir);
      await fits(page, "1-treasure");
      await button(page, t.account).click();
      await fits(page, "2-account");
      await button(page, t.close).click();
      await button(page, t.surah).click();
      await expect(page).toHaveURL(/#surah/);
    });

    test(`${lang} on the surah`, async ({ page }) => {
      await page.goto("/#surah");
      await page.getByRole("combobox").selectOption("114");
      await button(page, t.next).click();
      await expect(page.locator(".quran")).toHaveAttribute("dir", "rtl");
      await button(page, t.know).click();
      await expect(page.getByText(t.tally)).toBeVisible();
      await fits(page, "3-surah");
      await button(page, new RegExp(t.change)).click();
      await fits(page, "4-session");
      await button(page, t.close).click();
      await button(page, t.offline).click();
      await fits(page, "5-offline");
    });

    test(`${lang} on the solo screen`, async ({ page }) => {
      await page.goto("/#solo");
      await expect(page.locator(".solo-ayah").first()).toBeVisible();
      await fits(page, "6-solo");
    });

    test(`${lang} for the people`, async ({ page }) => {
      await page.goto("/");
      await button(page, t.person).click();
      await fits(page, "7-people");
      await button(page, t.edit).click();
      await fits(page, "8-person");
    });
  });
}

test("the globe changes the language, also after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: /اللغة/ }).selectOption("العربية");
  await expect(page.getByRole("heading", { name: "كنزي" })).toBeVisible();
  // Nobody has given a name yet.
  await expect(page.getByRole("button", { name: /تغيير الشخص: أنا/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "كنزي" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("in Arabic the next ayah is to the left, and the player stays as on any player", async ({ page }) => {
  await given(page, { "hifz.language": 0 });
  await page.addInitScript(() => localStorage.setItem("hifz.language", "ar"));
  await page.goto("/#surah");
  const left = async (name: string) =>
    (await page.getByRole("button", { name, exact: true }).boundingBox())!.x;
  expect(await left("عرض الآية التالية")).toBeLessThan(await left("عرض الآية السابقة"));
  expect(await left("الآية التالية")).toBeGreaterThan(await left("الآية السابقة"));
});

test("numbers can be typed with an Arabic keyboard", async ({ page }) => {
  await page.goto("/#surah");
  await page.getByRole("button", { name: "Change", exact: false }).last().click();
  const field = page.getByRole("textbox", { name: "Repeat the range" });
  await field.fill("٢٥");
  await field.press("Enter");
  await expect(field).toHaveValue("25");
});
