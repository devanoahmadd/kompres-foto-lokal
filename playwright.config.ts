import { defineConfig, devices } from '@playwright/test';

// PORT_E2E: bila 4173 sedang dipakai preview lain (misal milik pengguna), uji jalan di port lain.
const PORT = Number(process.env.PORT_E2E ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort${process.env.PORT_E2E ? " --bypass-lock" : ""}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
