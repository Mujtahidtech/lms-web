import { defineConfig } from "@playwright/test";

/**
 * E2E smoke config. NOTE (phase 8): the Playwright library is installed, but
 * the Chromium binary could not be downloaded in the build environment
 * (network failure), so these specs have NOT been executed here yet.
 * Run locally with:  npx playwright install chromium && npm run test:e2e
 * (start the app first — `npm run build && npm run start` — or set
 * PLAYWRIGHT_BASE_URL to a running instance).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    locale: "ar-EG",
  },
});
