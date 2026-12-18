import { defineConfig, devices } from '@playwright/test'

const externalURL = process.env.PLAYWRIGHT_BASE_URL
const baseURL = externalURL ? externalURL.replace(/\/?$/, '/') : 'http://127.0.0.1:5197/'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH },
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: devices['Pixel 7'] },
  ],
  webServer: externalURL ? undefined : {
    command: 'npm run dev -- --host 127.0.0.1 --port 5197 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
