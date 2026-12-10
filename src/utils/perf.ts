import { Page, TestInfo } from '@playwright/test';

export interface NavigationMetrics {
  ttfb: number;
  domContentLoaded: number;
  load: number;
  transferKb: number;
  requests: number;
}

export interface WebVitals {
  lcp: number;
  cls: number;
  fcp: number;
}

/**
 * Instala observadores de Web Vitals ANTES de navegar (addInitScript), para no perder
 * las entradas tempranas de LCP/CLS. Solo Chromium expone LCP y layout-shift.
 */
export async function installVitalsObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __vitals: { lcp: number; cls: number; fcp: number } };
    w.__vitals = { lcp: 0, cls: 0, fcp: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__vitals.lcp = Math.max(w.__vitals.lcp, e.startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!e.hadRecentInput) w.__vitals.cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (e.name === 'first-contentful-paint') w.__vitals.fcp = e.startTime;
      }).observe({ type: 'paint', buffered: true });
    } catch {
      /* navegador sin soporte: se reportan ceros */
    }
  });
}

export async function readVitals(page: Page): Promise<WebVitals> {
  return page.evaluate(() => (window as unknown as { __vitals: WebVitals }).__vitals);
}

export async function readNavigationMetrics(page: Page): Promise<NavigationMetrics> {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const transfer = resources.reduce((acc, r) => acc + (r.transferSize || 0), nav.transferSize || 0);
    return {
      ttfb: Math.round(nav.responseStart - nav.startTime),
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
      load: Math.round(nav.loadEventEnd - nav.startTime),
      transferKb: Math.round(transfer / 1024),
      requests: resources.length + 1,
    };
  });
}

/** Percentil simple (nearest-rank). */
export const percentile = (values: number[], p: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
};

export async function attachMetrics(testInfo: TestInfo, name: string, data: unknown): Promise<void> {
  await testInfo.attach(name, { body: JSON.stringify(data, null, 2), contentType: 'application/json' });
  testInfo.annotations.push({ type: 'metrics', description: `${name}: ${JSON.stringify(data)}` });
}
