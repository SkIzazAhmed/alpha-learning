import { defineConfig, devices } from '@playwright/test'

const phone = { ...devices['iPhone 13'], browserName: 'chromium' }

export default defineConfig({
  testDir: 'e2e',
  use: {
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME || undefined },
  },
  projects: [
    // The normal build: accounts off, exactly as before.
    {
      name: 'phone',
      testIgnore: 'account.spec.js',
      use: { ...phone, baseURL: 'http://localhost:4173' },
    },
    // A build with the stand-in account backend, for the sign-in and sync flow.
    {
      name: 'phone-accounts',
      testMatch: 'account.spec.js',
      use: { ...phone, baseURL: 'http://localhost:4174' },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npx vite preview --port 4173',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 180000,
    },
    {
      command:
        'VITE_FAKE_AUTH=1 npx vite build --outDir dist-fake && npx vite preview --outDir dist-fake --port 4174',
      url: 'http://localhost:4174',
      reuseExistingServer: true,
      timeout: 180000,
    },
  ],
})
