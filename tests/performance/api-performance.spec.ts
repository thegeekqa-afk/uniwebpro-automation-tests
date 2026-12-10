import { test, expect } from '@fixtures';
import { env } from '@config/env';
import { attachMetrics, percentile } from '@utils/perf';

const ENDPOINTS = ['/api/stats', '/api/trends', '/api/activities', '/api/carreras', '/api/materias', '/api/estudiantes'];
const SAMPLES = 8;

/**
 * API performance: p50/p95 latency per endpoint and behavior under light load.
 * This is not a stress test: concurrency is kept low so the environment is not affected.
 */
test.describe('API performance', { tag: '@performance' }, () => {
  for (const path of ENDPOINTS) {
    test(`${path}: p95 below the SLA (${env.budgets.apiSlaMs} ms)`, async ({ http }, testInfo) => {
      await http.raw('GET', path); // warm-up (DNS/TLS)
      const durations: number[] = [];
      for (let i = 0; i < SAMPLES; i++) durations.push((await http.raw('GET', path)).durationMs);

      const metrics = { p50: percentile(durations, 50), p95: percentile(durations, 95), max: Math.max(...durations), samples: durations };
      await attachMetrics(testInfo, `latency${path.replace(/\//g, '-')}`, metrics);
      expect(metrics.p95).toBeLessThan(env.budgets.apiSlaMs);
    });
  }

  test('10 concurrent requests respond without errors or severe degradation', async ({ http }, testInfo) => {
    const baseline = (await http.raw('GET', '/api/stats')).durationMs;
    const results = await Promise.all(Array.from({ length: 10 }, () => http.raw('GET', '/api/estudiantes')));

    const durations = results.map((r) => r.durationMs);
    await attachMetrics(testInfo, 'concurrency', { baseline, p95: percentile(durations, 95), statuses: results.map((r) => r.status) });
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(percentile(durations, 95)).toBeLessThan(env.budgets.apiSlaMs * 2);
  });

  test('list response sizes stay bounded (no pagination)', async ({ http }, testInfo) => {
    const sizes: Record<string, number> = {};
    for (const path of ['/api/carreras', '/api/materias', '/api/estudiantes']) {
      const { response } = await http.raw('GET', path);
      sizes[path] = Math.round((await response.body()).length / 1024);
    }
    await attachMetrics(testInfo, 'response-sizes-kb', sizes);
    // Lists grow without limit: early warning before it affects the UI.
    for (const [path, kb] of Object.entries(sizes)) expect.soft(kb, `${path} (KB)`).toBeLessThan(500);
  });

  test('responses are served compressed', async ({ http }) => {
    const { response } = await http.raw('GET', '/api/estudiantes', undefined, { 'Accept-Encoding': 'gzip, br' });
    const encoding = response.headers()['content-encoding'] ?? '';
    expect(encoding).toMatch(/gzip|br|zstd/);
  });
});
