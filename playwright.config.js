import { defineConfig, devices } from '@playwright/test'

// Screen tests (FT-34). Run with: npm run test:e2e
// They start the app in emulator mode and need the Firebase emulator running
// (npm run test:e2e does both via firebase emulators:exec).
const chrome = process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {}

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173/finance-tracker/',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...chrome,
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, ...chrome } },
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, ...chrome } },
  ],
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173/finance-tracker/',
    env: { VITE_USE_EMULATOR: 'true' },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
