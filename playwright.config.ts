import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const systemChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 18_000 },
  use: {
    baseURL: 'http://127.0.0.1:48632',
    viewport: { width: 1536, height: 900 },
    launchOptions: {
      executablePath:
        process.env.SFS_CHROME ||
        (existsSync(systemChrome) ? systemChrome : undefined),
      args: [
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--disable-background-timer-throttling',
      ],
    },
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { SFS_PORT: '48632' },
    url: 'http://127.0.0.1:48632/__smart_factory_studio__/ready',
    reuseExistingServer: false,
  },
})
