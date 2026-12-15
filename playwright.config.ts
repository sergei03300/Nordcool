import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

// Browser tests for the shop and the admin. Needs a built app and a database with the demo catalog:
//   npm run catalog:import && npm run demo:enrich && npm run build && npm run e2e
// Uses ADMIN_USER / ADMIN_PASSWORD from .env for the admin tests.
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/pl`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
