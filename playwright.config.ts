import { defineConfig, devices, Project } from '@playwright/test';
import { env } from './src/config/env';

const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

/** Matriz cross-browser: mismos specs en 3 motores de escritorio y 2 dispositivos móviles. */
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
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ...(env.isCI ? [['junit', { outputFile: 'test-results/junit.xml' }] as const, ['github'] as const] : []),
  ],
  use: {
    baseURL: env.baseUrl,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // La cabecera de trazabilidad solo va en llamadas de API: en el navegador rompería el CORS de Google Fonts.
    { name: 'api', testDir: './tests/api', use: { extraHTTPHeaders: { 'X-QA-Run': env.runId } } },
    { name: 'functional', testDir: './tests/functional', use: desktop },
    { name: 'a11y', testDir: './tests/a11y', use: desktop },
    ...crossBrowser,
    // Rendimiento en serie: evita que la concurrencia de la propia suite distorsione las métricas.
    { name: 'performance', testDir: './tests/performance', use: desktop, fullyParallel: false },
    { name: 'security', testDir: './tests/security', use: desktop },
    // Limpieza manual de datos huérfanos con prefijo QA-AUTO (npm run cleanup).
    { name: 'cleanup', testDir: './scripts', testMatch: 'cleanup.spec.ts' },
  ],
});
