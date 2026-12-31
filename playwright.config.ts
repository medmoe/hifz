import { defineConfig, devices } from "@playwright/test";

// The real app, as built for users, in the engines of iPhone and Android.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 20_000,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173",
    trace: "retain-on-failure",
    // Its requests would escape page.route. offline.spec.ts allows it.
    serviceWorkers: "block",
  },
  webServer: {
    command: "npx vite build --outDir dist-e2e --logLevel error && npx vite preview --outDir dist-e2e --port 4173 --strictPort --bypass-lock",
    url: "http://localhost:4173",
  },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "android", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
});
