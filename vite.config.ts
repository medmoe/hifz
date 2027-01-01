import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { CLOUD } from "./src/cloud.ts";
import { serviceWorker } from "./scripts/sw_plugin.ts";

// Phones only allow the microphone on a secure connection (npm run phone:mic).
const https = process.env.HIFZ_HTTPS
  ? { key: readFileSync("certs/key.pem"), cert: readFileSync("certs/cert.pem") }
  : undefined;

// What the pages may load and where they may send anything. GitHub Pages cannot
// send this as a header, so it does not cover the worker that recognizes speech.
// Only in the build: the development server needs scripts within the page.
const pagePolicy: Plugin = {
  name: "hifz-page-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: [
          "default-src 'self'",
          "script-src 'self' 'wasm-unsafe-eval'",
          `connect-src 'self' https://everyayah.com ${CLOUD}`,
          "media-src 'self' blob:",
          "font-src 'self' data:", // small fonts are embedded in the styles
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join("; "),
      },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  // Relative, so the app works on its own domain and under github.io/hifz/.
  base: "./",
  plugins: [react(), serviceWorker(), pagePolicy],
  // Not the port of `npm run phone`: its service worker would answer instead.
  server: { port: 5175 },
  preview: { https },
  worker: { format: "es" },
  build: { rolldownOptions: { input: ["index.html", "mic.html"] } },
});
