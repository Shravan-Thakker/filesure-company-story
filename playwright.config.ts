import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.pw.ts",
  workers: 1,
  timeout: 60000,
  use: {
    actionTimeout: 7000,
    channel: "chrome",
    baseURL: "http://127.0.0.1:4174",
    reducedMotion: "reduce",
  },
  webServer: {
    command:
      "npm run build && npm exec vite -- preview --host 127.0.0.1 --port 4174 --strictPort",
    url: "http://127.0.0.1:4174",
  },
});
