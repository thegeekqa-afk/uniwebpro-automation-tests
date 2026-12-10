import { defineConfig, devices, Project } from '@playwright/test';
import { env } from './src/config/env';

const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

/** Cross-browser matrix: same specs on 3 desktop engines and 2 mobile devices. */
const crossBrowser: Project[] = [
  { name: 'cross-chromium', use: desktop },
  { name: 'cross-firefox', use: { ...devices['Desktop Firefox'], viewport: desktop.viewport } },
  { name: 'cross-webkit', use: { ...devices['Desktop Safari'], viewport: desktop.viewport } },
  { name: 'cross-mobile-chrome', use: devices['Pixel 7'] },
  { name: 'cross-mobile-safari', use: devices['iPhone 15'] },
].map((p) => ({ ...p, testDir: './tests/cross-browser' }));

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: env.isCI ? 2 : 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // In CI each job writes a blob report (named after REPORT_ID); the pipeline's `report` job
  // merges them into a single HTML report plus the Actions job summary.
  reporter: env.isCI
    ? [['list'], ['github'], ['blob', { fileName: `${process.env.REPORT_ID ?? 'report'}.zip` }]]
    : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: env.baseUrl,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // The traceability header is only sent on API calls: in the browser it would break Google Fonts CORS.
    { name: 'api', testDir: './tests/api', use: { extraHTTPHeaders: { 'X-QA-Run': env.runId } } },
    { name: 'functional', testDir: './tests/functional', use: desktop },
    { name: 'a11y', testDir: './tests/a11y', use: desktop },
    ...crossBrowser,
    // Serial performance runs: keeps the suite's own concurrency from skewing the metrics.
    { name: 'performance', testDir: './tests/performance', use: desktop, fullyParallel: false },
    { name: 'security', testDir: './tests/security', use: desktop },
    // Manual cleanup of orphan data with the QA-AUTO prefix (npm run cleanup).
    { name: 'cleanup', testDir: './scripts', testMatch: 'cleanup.spec.ts' },
  ],
});
