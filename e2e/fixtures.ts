import { test as base, expect, type Page } from "@playwright/test";

const DAY = 86_400_000;
export const ME = { id: "me", name: "Yusuf", color: 0 };
export const SISTER = { id: "sister", name: "Maryam", color: 1 };

/** One second of a quiet tone, instead of the real recitations. */
function tone(): Buffer {
  const rate = 8000;
  const wav = Buffer.alloc(44 + rate * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + rate * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(rate * 2, 40);
  for (let i = 0; i < rate; i++) wav.writeInt16LE(3000 * Math.sin(i / 4), 44 + i * 2);
  return wav;
}

export const memorized = (daysAgo = 0) => ({
  memorized: true,
  reviewedAt: Date.now() - daysAgo * DAY,
  interval: 7,
  updatedAt: Date.now(),
});

/** Stored data as it is before the app is opened. Reloading does not repeat it. */
export async function given(page: Page, stored: Record<string, unknown>) {
  await page.addInitScript((data) => {
    if (localStorage.getItem("test.seeded")) return;
    localStorage.setItem("test.seeded", "1");
    for (const [key, value] of Object.entries(data)) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }, stored);
}

/** Every test fails on an uncaught error, and never uses the network. */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      // Whatever the page policy (vite.config.ts) blocks, the app needs.
      page.on("console", (m) => {
        if (m.type() === "error" && /content security policy/i.test(m.text())) errors.push(m.text());
      });
      // Unlike Chrome, WebKit would really play the sound on this computer.
      await page.addInitScript(() => {
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          this.muted = true;
          return play.call(this);
        };
      });
      await page.route("https://everyayah.com/**", (route) =>
        route.fulfill({
          body: tone(),
          contentType: "audio/wav",
          headers: { "access-control-allow-origin": "*" },
        }),
      );
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
