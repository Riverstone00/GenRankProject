import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3137";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, channel: process.env.PW_CHANNEL || (process.platform === "win32" ? "msedge" : undefined) },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: "npm run start -- --hostname 127.0.0.1 --port 3137", url: baseURL }
});
