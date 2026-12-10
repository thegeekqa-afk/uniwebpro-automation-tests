import { test, expect } from '@fixtures';
import { env } from '@config/env';
import { attachMetrics, percentile } from '@utils/perf';

const ENDPOINTS = ['/api/stats', '/api/trends', '/api/activities', '/api/carreras', '/api/materias', '/api/estudiantes'];
const SAMPLES = 8;

/**
 * Rendimiento de API: latencia p50/p95 por endpoint y comportamiento bajo una carga ligera.
 * No es una prueba de estrés: la concurrencia se mantiene baja para no afectar al entorno.
 */
test.describe('Rendimiento de la API', { tag: '@performance' }, () => {
  for (const path of ENDPOINTS) {
    test(`${path}: p95 por debajo del SLA (${env.budgets.apiSlaMs} ms)`, async ({ http }, testInfo) => {
      await http.raw('GET', path); // calentamiento (DNS/TLS)
      const durations: number[] = [];
      for (let i = 0; i < SAMPLES; i++) durations.push((await http.raw('GET', path)).durationMs);

      const metrics = { p50: percentile(durations, 50), p95: percentile(durations, 95), max: Math.max(...durations), samples: durations };
      await attachMetrics(testInfo, `latencia${path.replace(/\//g, '-')}`, metrics);
      expect(metrics.p95).toBeLessThan(env.budgets.apiSlaMs);
    });
  }

  test('10 peticiones concurrentes responden sin errores ni degradación severa', async ({ http }, testInfo) => {
    const baseline = (await http.raw('GET', '/api/stats')).durationMs;
    const results = await Promise.all(Array.from({ length: 10 }, () => http.raw('GET', '/api/estudiantes')));

    const durations = results.map((r) => r.durationMs);
    await attachMetrics(testInfo, 'concurrencia', { baseline, p95: percentile(durations, 95), statuses: results.map((r) => r.status) });
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(percentile(durations, 95)).toBeLessThan(env.budgets.apiSlaMs * 2);
  });

  test('el tamaño de las respuestas de listado se mantiene acotado (sin paginación)', async ({ http }, testInfo) => {
    const sizes: Record<string, number> = {};
    for (const path of ['/api/carreras', '/api/materias', '/api/estudiantes']) {
      const { response } = await http.raw('GET', path);
      sizes[path] = Math.round((await response.body()).length / 1024);
    }
    await attachMetrics(testInfo, 'tamano-respuestas-kb', sizes);
    // Las listas crecen sin límite: alerta temprana antes de que afecte a la UI.
    for (const [path, kb] of Object.entries(sizes)) expect.soft(kb, `${path} (KB)`).toBeLessThan(500);
  });

  test('las respuestas se sirven comprimidas', async ({ http }) => {
    const { response } = await http.raw('GET', '/api/estudiantes', undefined, { 'Accept-Encoding': 'gzip, br' });
    const encoding = response.headers()['content-encoding'] ?? '';
    expect(encoding).toMatch(/gzip|br|zstd/);
  });
});
