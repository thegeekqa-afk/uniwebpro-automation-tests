import { test, expect } from '@fixtures';
import { DashboardPage } from '@pages/Pages';
import { aCarrera } from '@builders/index';
import { knownBug } from '@utils/knownBug';

test.describe('Tablero (Resumen Corporativo)', { tag: '@functional' }, () => {
  test('las tarjetas de totales coinciden con /api/stats', { tag: '@smoke' }, async ({ dashboardPage, dashboardApi }) => {
    const statsResponse = dashboardPage.waitForApi('/api/stats');
    await dashboardPage.open();
    const stats = await (await statsResponse).json();

    // Oráculo: la UI se compara con la respuesta que la propia página recibió.
    expect.soft(await dashboardPage.statValue('Total de Estudiantes')).toBe(stats.totalEstudiantes);
    expect.soft(await dashboardPage.statValue('Carreras Activas')).toBe(stats.totalCarreras);
    expect.soft(await dashboardPage.statValue('Materias Registradas')).toBe(stats.totalMaterias);
    await expect(dashboardPage.previewBanner).toBeHidden();
    // Y la API sigue siendo la misma fuente de verdad.
    expect((await dashboardApi.stats()).body.isMock).toBe(false);
  });

  test('muestra la tendencia de cada carrera con su porcentaje y número de estudiantes', async ({ dashboardPage }) => {
    const trendsResponse = dashboardPage.waitForApi('/api/trends');
    await dashboardPage.open();
    const trends: { label: string; value: number; count: number }[] = await (await trendsResponse).json();

    expect(trends.length).toBeGreaterThan(0);
    for (const t of trends) {
      await expect.soft(dashboardPage.trendsCard).toContainText(DashboardPage.trendText(t.label, t.value, t.count));
    }
  });

  test('lista las actividades recientes que devuelve la API', async ({ dashboardPage }) => {
    const activitiesResponse = dashboardPage.waitForApi('/api/activities');
    await dashboardPage.open();
    const activities: { title: string; desc: string }[] = await (await activitiesResponse).json();

    await expect(dashboardPage.activityTitles).toHaveCount(activities.length);
    for (const a of activities) await expect.soft(dashboardPage.activitiesCard).toContainText(a.desc);
    await expect(dashboardPage.activitiesCard).toContainText(/hace /);
  });

  test('la guía de inicio rápido describe los tres pasos', async ({ dashboardPage }) => {
    await dashboardPage.open();
    await expect(dashboardPage.quickStart).toBeVisible();
    for (const step of ['1. Configura Carreras', '2. Registra Materias', '3. Añade Estudiantes']) {
      await expect.soft(dashboardPage.main.getByText(step)).toBeVisible();
    }
  });

  test('"Carreras Activas" excluye las carreras inactivas', { tag: '@write' }, async ({ dashboardPage, carrerasApi, data }) => {
    knownBug('UWP-010');
    await data.createCarrera(aCarrera().with({ estado: 'inactiva' }).build());
    const activas = (await carrerasApi.all()).filter((c) => c.estado === 'activa').length;

    await dashboardPage.open();
    expect(await dashboardPage.statValue('Carreras Activas')).toBe(activas);
  });
});

test.describe('Tablero: estados de la UI (API simulada)', { tag: ['@functional', '@mock'] }, () => {
  test('muestra el aviso de previsualización cuando el backend usa datos de prueba', async ({ dashboardPage, mock }) => {
    await mock.json('/api/stats', { totalEstudiantes: 2, totalCarreras: 4, totalMaterias: 3, isMock: true, dbError: 'ECONNREFUSED' });
    await dashboardPage.open();

    await expect(dashboardPage.previewBanner).toBeVisible();
    expect(await dashboardPage.statValue('Total de Estudiantes')).toBe(2);
  });

  test('muestra estados vacíos cuando no hay tendencias ni actividades', async ({ dashboardPage, mock }) => {
    await mock.json('/api/trends', []);
    await mock.json('/api/activities', []);
    await dashboardPage.open();

    await expect(dashboardPage.trendsEmpty).toBeVisible();
    await expect(dashboardPage.activitiesEmpty).toBeVisible();
  });

  test('si la API falla, el tablero sigue usable y muestra totales en cero', async ({ dashboardPage, mock }) => {
    await mock.serverError('/api/stats');
    await mock.serverError('/api/trends');
    await mock.serverError('/api/activities');
    await dashboardPage.open();

    expect(await dashboardPage.statValue('Total de Estudiantes')).toBe(0);
    await expect(dashboardPage.activitiesEmpty).toBeVisible();
    await dashboardPage.sidebar.goTo('Carreras');
    await expect(dashboardPage.heading).toHaveText('Gestión de Carreras');
  });
});
