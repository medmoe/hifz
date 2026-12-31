import { expect, given, ME, memorized, SISTER, test } from "./fixtures";

const shared = { "hifz.profiles": { list: [ME, SISTER] } };
const who = "Who is memorizing?";

test.describe("a device shared by two people", () => {
  test.beforeEach(({ page }) => given(page, shared));

  test("asks who is memorizing when the app opens", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: who })).toBeVisible();
  });

  test("opening a surah shows the surah", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Maryam/ }).first().click();
    await page.getByRole("button", { name: /An-Naas/ }).click();
    await expect(page.getByRole("combobox", { name: "Surah" })).toHaveValue("114");
  });

  test("a reload stays on the surah, with the same person", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Maryam/ }).first().click();
    await page.getByRole("button", { name: /An-Naas/ }).click();
    await page.getByRole("button", { name: "I know it!" }).click();
    await page.reload();
    await expect(page.getByRole("combobox", { name: "Surah" })).toHaveValue("114");
    await expect(page.getByText("1 of 6 ayat memorized")).toBeVisible();
    await page.getByRole("button", { name: "My treasure" }).click();
    await expect(page.getByRole("button", { name: /Change person: Maryam/ })).toBeVisible();
  });

  test("choosing a person continues to the screen that was opened", async ({ page }) => {
    await page.goto("/#surah");
    await page.getByRole("button", { name: /Yusuf/ }).first().click();
    await expect(page.getByRole("combobox", { name: "Surah" })).toBeVisible();
  });

  test("the back button does not return to the list of people", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Yusuf/ }).first().click();
    await page.getByRole("button", { name: /Change person/ }).click();
    await page.getByRole("button", { name: /Maryam/ }).first().click();
    await page.getByRole("button", { name: /An-Naas/ }).click();
    await expect(page.getByRole("combobox", { name: "Surah" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "My treasure" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: who })).toBeHidden();
  });

  test("each person has their own progress", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Yusuf/ }).first().click();
    await page.getByRole("button", { name: /An-Naas/ }).click();
    await page.getByRole("button", { name: "I know it!" }).click();
    await page.getByRole("button", { name: "My treasure" }).click();
    await expect(page.getByText(/^1 ayah memorized$/)).toBeVisible();
    await page.getByRole("button", { name: /Change person/ }).click();
    await page.getByRole("button", { name: /Maryam/ }).first().click();
    await expect(page.getByText(/^0 ayat memorized$/)).toBeVisible();
  });

  test("deleting the person in use leads to the other one", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Yusuf/ }).first().click();
    await page.getByRole("button", { name: /Change person/ }).click();
    await page.getByRole("button", { name: "Edit Yusuf" }).click();
    await page.getByRole("button", { name: "Delete this person" }).click();
    await page.getByRole("button", { name: "Delete Yusuf" }).click();
    await expect(page.getByRole("button", { name: /Change person: Maryam/ })).toBeVisible();
  });
});

test("one person is never asked, and progress from before profiles is kept", async ({ page }) => {
  await given(page, { "hifz.progress": { "112:1": memorized() } });
  await page.goto("/");
  await expect(page.getByText(/^1 ayah memorized$/)).toBeVisible();
  await page.getByRole("button", { name: /An-Naas/ }).click();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Surah" })).toHaveValue("114");
});
