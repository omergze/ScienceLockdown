import { existsSync } from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

// macOS'ta GPU (Metal) kullanılır; diğer sistemlerde yazılım çizimi (SwiftShader).
const gl =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
// Playwright'ın kendi Chromium'u kurulu değilse sistemdeki Google Chrome kullanılır.
const browser = existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' };
const PORT = 4173;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 420_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e-report.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    launchOptions: { args: gl }, ...browser,
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    { name: 'desktop', testIgnore: /tablet\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, launchOptions: { args: gl }, ...browser } },
    {
      name: 'tablet',
      testMatch: /tablet\.spec\.ts/,
      use: { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: false, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', launchOptions: { args: gl }, ...browser },
    },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
