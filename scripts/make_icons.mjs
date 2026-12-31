// Draws the app icons, a small finished dome, into public/icons.
// Only needed when the design changes: node scripts/make_icons.mjs
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { buildTiles, css, shade, star, tileColor } from "../src/mosaic.ts";

const COUNT = 32; // four rings of eight
const { tiles, inner } = buildTiles(COUNT);
const path = (points) => `M${points.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}Z`;
const dome = tiles.map((tile, i) => {
  const [bottom, right, top, left] = tile;
  const color = tileColor(Math.floor(i / 8), 4); // one colour for each ring
  return `<path d="${path([bottom, top, left])}" fill="${css(shade(color, 0.12))}"/>
    <path d="${path([bottom, right, top])}" fill="${css(shade(color, -0.14))}"/>
    <path d="${path(tile)}" fill="none" stroke="#ffe3a0" stroke-width="5" stroke-linejoin="round"/>`;
});
// Android cuts icons to its own shape; only the inner 80% is sure to be seen.
const VIEW = 510;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}">
  <rect x="${-VIEW}" y="${-VIEW}" width="100%" height="100%" fill="#1c2766"/>${dome.join("")}
  <path d="${path(star(inner))}" fill="#ffcb4d"/></svg>`;

await mkdir("public/icons", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  await page.screenshot({ path: `public/icons/${size}.png` });
}
await browser.close();
