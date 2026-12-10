import { test, expect } from '@fixtures';
import { env } from '@config/env';
import { knownBug } from '@utils/knownBug';
import { attachMetrics, installVitalsObserver, readNavigationMetrics, readVitals } from '@utils/perf';

/** Rendimiento de frontend: Core Web Vitals, tiempos de carga y presupuesto de recursos. */
test.describe('Rendimiento web (Core Web Vitals)', { tag: '@performance' }, () => {
  for (const view of ['dashboardPage', 'carrerasPage', 'estudiantesPage'] as const) {
    test(`${view}: LCP, CLS y tiempo de carga dentro del presupuesto`, async ({ dashboardPage, carrerasPage, estudiantesPage, page }, testInfo) => {
      const target = { dashboardPage, carrerasPage, estudiantesPage }[view];
      await installVitalsObserver(page);
      const started = Date.now();
      await target.open();
      const readyMs = Date.now() - started;
      await page.waitForLoadState('load');
      await page.waitForTimeout(1_000); // deja asentar animaciones de entrada para medir CLS

      const vitals = await readVitals(page);
      const nav = await readNavigationMetrics(page);
      await attachMetrics(testInfo, `web-vitals-${view}`, { ...vitals, ...nav, readyMs });

      expect.soft(vitals.lcp, 'LCP (ms)').toBeLessThan(env.budgets.lcpMs);
      expect.soft(vitals.cls, 'CLS').toBeLessThan(env.budgets.clsMax);
      expect.soft(nav.ttfb, 'TTFB (ms)').toBeLessThan(800);
      expect(readyMs, 'vista con datos lista (ms)').toBeLessThan(env.budgets.pageLoadMs);
    });
  }

  test('el bundle de JavaScript respeta el presupuesto de tamaño', async ({ dashboardPage, page }, testInfo) => {
    const scripts: { url: string; bytes: number }[] = [];
    page.on('response', async (r) => {
      if (r.request().resourceType() === 'script' && r.url().includes('/assets/')) {
        scripts.push({ url: r.url(), bytes: (await r.body()).length });
      }
    });
    await dashboardPage.open();
    await page.waitForLoadState('load');

    const totalKb = Math.round(scripts.reduce((a, s) => a + s.bytes, 0) / 1024);
    await attachMetrics(testInfo, 'bundle-js', { totalKb, scripts });
    expect(totalKb).toBeLessThan(env.budgets.jsBundleKb);
  });

  test('los recursos estáticos con hash se cachean a largo plazo', async ({ dashboardPage, page }) => {
    const assets: { url: string; cache: string }[] = [];
    page.on('response', (r) => {
      if (/\/assets\/index-[\w-]+\.(js|css)$/.test(r.url())) assets.push({ url: r.url(), cache: r.headers()['cache-control'] ?? '' });
    });
    await dashboardPage.open();

    expect(assets.length).toBeGreaterThan(0);
    // Hoy se sirven con max-age=0: cada visita revalida JS y CSS.
    knownBug('UWP-023');
    for (const a of assets) expect.soft(a.cache, a.url).toMatch(/max-age=(\d{5,})|immutable/);
  });

  test('una API lenta no bloquea la navegación (degradación controlada)', async ({ dashboardPage, mock, page }) => {
    await mock.json('/api/trends', [], 200, 4_000);
    const started = Date.now();
    await page.goto('/');
    await expect(dashboardPage.heading).toBeVisible();
    expect(Date.now() - started, 'el layout no espera a la API lenta').toBeLessThan(3_500);
  });
});
