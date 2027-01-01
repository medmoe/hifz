import type { Browser, Page } from "@playwright/test";
import { CLOUD } from "../src/cloud";
import { CODE, FakeCloud } from "./cloud";
import { expect, given, ME, memorized, SISTER, test } from "./fixtures";

const person = (list: object[], progress: object) => ({
  "hifz.profiles": { list },
  "hifz.settings.me": { surah: 112, first: 1, count: 4, repeats: 2 },
  "hifz.progress.me": progress,
});

async function connect(page: Page, cloud: FakeCloud) {
  await page.route(`${CLOUD}/**`, async (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "apikey, authorization, content-type",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (!cloud.online) return route.abort();
    const token = (await request.headerValue("authorization"))?.slice(7) ?? null;
    const { status, body } = cloud.handle(request.url(), request.postDataJSON(), token);
    return route.fulfill({ status, headers, body: body === null ? "" : JSON.stringify(body) });
  });
}

async function signIn(page: Page) {
  await page.getByRole("button", { name: /on another device|all your devices/ }).click();
  await page.getByRole("textbox", { name: "Email address" }).fill("family@example.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await page.getByRole("textbox", { name: "Code" }).fill(CODE);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const synced = (page: Page) =>
  expect(page.getByRole("status").filter({ hasText: /Synced today/ })).toBeVisible();

/** To look at, with SHOTS=<folder>. WebKit adds styles for it, which the page policy refuses. */
async function shot(page: Page, name: string) {
  const android = test.info().project.name === "android";
  if (process.env.SHOTS && android) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

/** A second device, with nothing on it. */
async function otherDevice(browser: Browser, cloud: FakeCloud, stored = {}) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await connect(page, cloud);
  await given(page, stored);
  await page.goto("/");
  return page;
}

test("progress made on one device appears on the other", async ({ page, browser }) => {
  test.setTimeout(45_000); // two devices, slow when the computer is busy
  const cloud = new FakeCloud();
  await connect(page, cloud);
  await given(page, person([ME], { "112:1": memorized(1) }));
  await page.goto("/");
  await signIn(page);
  await synced(page);
  await page.getByRole("button", { name: "Close" }).click();

  const computer = await otherDevice(browser, cloud);
  await signIn(computer);
  // The dashboard of the person who just arrived opens by itself.
  await expect(computer.getByRole("button", { name: /Change person: Yusuf/ })).toBeVisible();
  await expect(computer.getByText(/^1 ayah memorized$/)).toBeVisible();

  // No tap is needed: changes are sent by themselves, and fetched on opening.
  await computer.getByRole("button", { name: /An-Naas/ }).click();
  await computer.getByRole("button", { name: "I know it!" }).click();
  await expect.poll(() => [...cloud.families.values()][0].records.size, { timeout: 9000 }).toBe(2);
  await page.reload();
  await expect(page.getByText(/^2 ayat memorized$/)).toBeVisible();
  await computer.context().close();
});

test("a device that was already used asks who is who", async ({ page, browser }) => {
  test.setTimeout(45_000); // two devices, slow when the computer is busy
  const cloud = new FakeCloud();
  const phone = await otherDevice(browser, cloud, person([ME], { "112:1": memorized(1) }));
  await signIn(phone);
  await synced(phone); // or the account is still empty
  await phone.context().close();

  await connect(page, cloud);
  const here = { id: "here", name: "Me", color: 2 };
  await given(page, {
    "hifz.profiles": { list: [here, SISTER] },
    "hifz.progress.here": { "114:1": memorized() },
  });
  await page.goto("/");
  await page.getByRole("button", { name: /^.?Me/ }).first().click();
  await signIn(page);
  const ready = page.getByRole("button", { name: "Continue", exact: true });
  await expect(ready).toBeDisabled();
  await page.getByRole("group", { name: /^Me/ }).getByRole("radio", { name: "Yusuf" }).check();
  await page.getByRole("group", { name: /^Maryam/ }).getByRole("radio", { name: "Someone new" }).check();
  await shot(page, "who");
  await ready.click();
  await expect(page.getByRole("button", { name: /Change person: Yusuf/ })).toBeVisible();
  await expect(page.getByText(/^2 ayat memorized$/)).toBeVisible();
});

test("the code can still be entered after the phone reloaded the app, and a wrong one is explained", async ({ page }) => {
  await connect(page, new FakeCloud());
  await given(page, person([ME], { "112:1": memorized() }));
  await page.goto("/");
  await page.getByRole("button", { name: /all your devices/ }).click();
  await shot(page, "email");
  await page.getByRole("textbox", { name: "Email address" }).fill("family@example.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByRole("textbox", { name: "Code" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Enter your code/ }).click();
  await page.getByRole("textbox", { name: "Code" }).fill("000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("not right");
  await page.getByRole("textbox", { name: "Code" }).fill(CODE);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Signed in as")).toBeVisible();
  await shot(page, "in");
});

test("the account can be deleted, and the progress stays on the device", async ({ page }) => {
  const cloud = new FakeCloud();
  await connect(page, cloud);
  await given(page, person([ME], { "112:1": memorized() }));
  await page.goto("/");
  await signIn(page);
  await page.getByRole("button", { name: "Delete the account" }).click();
  expect(cloud.families.size).toBe(1); // it asks first
  await page.getByRole("button", { name: "Delete the account" }).click();
  await expect(page.getByRole("textbox", { name: "Email address" })).toBeVisible();
  expect(cloud.families.size).toBe(0);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText(/^1 ayah memorized$/)).toBeVisible();
});
