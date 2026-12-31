import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { serviceWorker } from "./scripts/sw_plugin.ts";

// Phones only allow the microphone on a secure connection (npm run phone:mic).
const https = process.env.HIFZ_HTTPS
  ? { key: readFileSync("certs/key.pem"), cert: readFileSync("certs/cert.pem") }
  : undefined;

export default defineConfig({
  // Relative, so the app works on its own domain and under github.io/hifz/.
  base: "./",
  plugins: [react(), serviceWorker()],
  // Not the port of `npm run phone`: its service worker would answer instead.
  server: { port: 5175 },
  preview: { https },
  worker: { format: "es" },
  build: { rolldownOptions: { input: ["index.html", "mic.html"] } },
});
