import { expect, test } from "./fixtures";

test("a failed download of the recognizer is explained", async ({ page }) => {
  await page.route("**/asr/**", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("/mic.html");
  await expect(page.getByRole("alert")).toContainText("could not be downloaded");
});
