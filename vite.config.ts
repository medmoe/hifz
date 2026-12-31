import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Phones only allow the microphone on a secure connection (npm run phone:mic).
const https = process.env.HIFZ_HTTPS
  ? { key: readFileSync("certs/key.pem"), cert: readFileSync("certs/cert.pem") }
  : undefined;

export default defineConfig({
  // Relative, so the app works on its own domain and under github.io/hifz/.
  base: "./",
  plugins: [react()],
  preview: { https },
  worker: { format: "es" },
  build: { rolldownOptions: { input: ["index.html", "mic.html"] } },
});
