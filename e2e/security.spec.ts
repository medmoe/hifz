import { test as plain } from "@playwright/test";
import { expect } from "./fixtures";

plain.use({ serviceWorkers: "block" });

for (const path of ["/", "/mic.html"]) {
  plain(`${path} cannot send anything to another site, or run added scripts`, async ({ page }) => {
    let sent = false;
    await page.route("https://example.com/**", (route) => {
      sent = true;
      return route.fulfill({ body: "", headers: { "access-control-allow-origin": "*" } });
    });
    await page.goto(path);
    const result = await page.evaluate(async () => {
      const script = document.createElement("script");
      script.textContent = "window.added = true";
      document.head.append(script);
      const reached = await fetch("https://example.com/?secret").then(() => true, () => false);
      return { reached, added: "added" in window };
    });
    expect({ ...result, sent }).toEqual({ reached: false, added: false, sent: false });
  });
}
