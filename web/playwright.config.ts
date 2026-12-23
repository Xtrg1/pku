import { defineConfig, devices } from '@playwright/test'

// Tests run against the production build, because offline support only exists there.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'line',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Set PKU_CHROMIUM to use a browser that is already installed.
    launchOptions: { executablePath: process.env.PKU_CHROMIUM || undefined },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI },
})
