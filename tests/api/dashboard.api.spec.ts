import { test, expect } from '@fixtures';
import { APP, env } from '@config/env';

test.describe('API Tablero: /api/stats, /api/trends, /api/activities', { tag: ['@api'] }, () => {
  test('GET /api/stats cumple el contrato y está conectado a la BD real', { tag: '@smoke' }, async ({ dashboardApi }) => {
    const { status, body, durationMs, contentType } = await dashboardApi.stats();

    expect(status).toBe(200);
    expect(contentType).toContain('application/json');
    expect(body.isMock, 'el backend cayó al mock en memoria').toBe(false);
    expect(body.dbError).toBeNull();
    expect(durationMs).toBeLessThan(env.budgets.apiSlaMs);
  });

  test('los totales de /api/stats coinciden con el tamaño de cada listado', async ({ dashboardApi, carrerasApi, materiasApi, estudiantesApi }) => {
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

  test('GET /api/trends: una entrada por carrera, conteos y porcentajes consistentes', async ({ dashboardApi, carrerasApi }) => {
    const [{ body: trends }, { body: stats }, carreras] = await Promise.all([dashboardApi.trends(), dashboardApi.stats(), carrerasApi.all()]);

    expect(trends.map((t) => t.label).sort()).toEqual(carreras.map((c) => c.nombre).sort());

    const total = trends.reduce((acc, t) => acc + t.count, 0);
    expect(total, 'la suma de estudiantes por carrera debe ser el total').toBe(stats.totalEstudiantes);
    for (const t of trends) {
      expect.soft(t.value, `porcentaje de ${t.label}`).toBe(total ? Math.round((t.count / total) * 100) : 0);
    }
  });

  test('GET /api/activities: máximo 5, ordenadas de la más reciente a la más antigua', async ({ dashboardApi }) => {
    const { body } = await dashboardApi.activities();

    expect(body.length).toBeLessThanOrEqual(APP.maxActivities);
    const times = body.map((a) => Date.parse(a.time));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    for (const a of body) {
      const expectedType = { est: 'estudiante', car: 'carrera', mat: 'materia' }[a.id.split('_')[0]];
      expect.soft(a.type, `tipo de ${a.id}`).toBe(expectedType);
    }
  });
});
