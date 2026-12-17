import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  use: { baseURL: "http://127.0.0.1:3001", trace: "retain-on-failure" },
  webServer: [
    {
      command:
        "node scripts/python.mjs -m uvicorn backend.main:app --host 127.0.0.1 --port 8001",
      url: "http://127.0.0.1:8001/api/health",
      env: {
        RETRACE_DB_PATH: resolve(`.test-data/e2e-${randomUUID()}.db`),
        GROQ_API_KEY: "",
        HINDSIGHT_API_URL: "",
      },
      reuseExistingServer: false,
    },
    {
      command:
        "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3001",
      url: "http://127.0.0.1:3001",
      env: { API_URL: "http://127.0.0.1:8001", NEXT_DIST_DIR: ".next-e2e" },
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
});
