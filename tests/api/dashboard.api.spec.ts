import { test, expect } from '@fixtures';
import { APP, env } from '@config/env';

test.describe('Dashboard API: /api/stats, /api/trends, /api/activities', { tag: ['@api'] }, () => {
  test('GET /api/stats matches the contract and is connected to the real DB', { tag: '@smoke' }, async ({ dashboardApi }) => {
    const { status, body, durationMs, contentType } = await dashboardApi.stats();

    expect(status).toBe(200);
    expect(contentType).toContain('application/json');
    expect(body.isMock, 'the backend fell back to the in-memory mock').toBe(false);
    expect(body.dbError).toBeNull();
    expect(durationMs).toBeLessThan(env.budgets.apiSlaMs);
  });

  test('/api/stats totals match the size of each list', async ({ dashboardApi, carrerasApi, materiasApi, estudiantesApi }) => {
    const [{ body: stats }, carreras, materias, estudiantes] = await Promise.all([
      dashboardApi.stats(),
      carrerasApi.all(),
      materiasApi.all(),
      estudiantesApi.all(),
    ]);

    expect.soft(stats.totalCarreras).toBe(carreras.length);
    expect.soft(stats.totalMaterias).toBe(materias.length);
    expect.soft(stats.totalEstudiantes).toBe(estudiantes.length);
  });

  test('GET /api/trends: one entry per program, consistent counts and percentages', async ({ dashboardApi, carrerasApi }) => {
    const [{ body: trends }, { body: stats }, carreras] = await Promise.all([dashboardApi.trends(), dashboardApi.stats(), carrerasApi.all()]);

    expect(trends.map((t) => t.label).sort()).toEqual(carreras.map((c) => c.nombre).sort());

    const total = trends.reduce((acc, t) => acc + t.count, 0);
    expect(total, 'the sum of students per program must equal the total').toBe(stats.totalEstudiantes);
    for (const t of trends) {
      expect.soft(t.value, `percentage for ${t.label}`).toBe(total ? Math.round((t.count / total) * 100) : 0);
    }
  });

  test('GET /api/activities: at most 5, sorted from newest to oldest', async ({ dashboardApi }) => {
    const { body } = await dashboardApi.activities();

    expect(body.length).toBeLessThanOrEqual(APP.maxActivities);
    const times = body.map((a) => Date.parse(a.time));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    for (const a of body) {
      const expectedType = { est: 'estudiante', car: 'carrera', mat: 'materia' }[a.id.split('_')[0]];
      expect.soft(a.type, `type of ${a.id}`).toBe(expectedType);
    }
  });
});
