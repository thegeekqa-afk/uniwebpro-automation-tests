import { test, expect } from '@fixtures';
import { DashboardPage } from '@pages/Pages';
import { aCarrera } from '@builders/index';
import { knownBug } from '@utils/knownBug';

test.describe('Dashboard (Resumen Corporativo)', { tag: '@functional' }, () => {
  test('the total cards match /api/stats', { tag: '@smoke' }, async ({ dashboardPage, dashboardApi }) => {
    const statsResponse = dashboardPage.waitForApi('/api/stats');
    await dashboardPage.open();
    const stats = await (await statsResponse).json();

    // Oracle: the UI is compared with the response the page itself received.
    expect.soft(await dashboardPage.statValue('Total de Estudiantes')).toBe(stats.totalEstudiantes);
    expect.soft(await dashboardPage.statValue('Carreras Activas')).toBe(stats.totalCarreras);
    expect.soft(await dashboardPage.statValue('Materias Registradas')).toBe(stats.totalMaterias);
    await expect(dashboardPage.previewBanner).toBeHidden();
    // And the API is still the same source of truth.
    expect((await dashboardApi.stats()).body.isMock).toBe(false);
  });

  test('shows each program trend with its percentage and number of students', async ({ dashboardPage }) => {
    const trendsResponse = dashboardPage.waitForApi('/api/trends');
    await dashboardPage.open();
    const trends: { label: string; value: number; count: number }[] = await (await trendsResponse).json();

    expect(trends.length).toBeGreaterThan(0);
    for (const t of trends) {
      await expect.soft(dashboardPage.trendsCard).toContainText(DashboardPage.trendText(t.label, t.value, t.count));
    }
  });

  test('lists the recent activities returned by the API', async ({ dashboardPage }) => {
    const activitiesResponse = dashboardPage.waitForApi('/api/activities');
    await dashboardPage.open();
    const activities: { title: string; desc: string }[] = await (await activitiesResponse).json();

    await expect(dashboardPage.activityTitles).toHaveCount(activities.length);
    for (const a of activities) await expect.soft(dashboardPage.activitiesCard).toContainText(a.desc);
    await expect(dashboardPage.activitiesCard).toContainText(/hace /);
  });

  test('the quick start guide describes the three steps', async ({ dashboardPage }) => {
    await dashboardPage.open();
    await expect(dashboardPage.quickStart).toBeVisible();
    for (const step of ['1. Configura Carreras', '2. Registra Materias', '3. Añade Estudiantes']) {
      await expect.soft(dashboardPage.main.getByText(step)).toBeVisible();
    }
  });

  test('"Carreras Activas" excludes inactive programs', { tag: '@write' }, async ({ dashboardPage, carrerasApi, data }) => {
    knownBug('UWP-010');
    await data.createCarrera(aCarrera().with({ estado: 'inactiva' }).build());
    const activeCount = (await carrerasApi.all()).filter((c) => c.estado === 'activa').length;

    await dashboardPage.open();
    expect(await dashboardPage.statValue('Carreras Activas')).toBe(activeCount);
  });
});

test.describe('Dashboard: UI states (mocked API)', { tag: ['@functional', '@mock'] }, () => {
  test('shows the preview banner when the backend uses mock data', async ({ dashboardPage, mock }) => {
    await mock.json('/api/stats', { totalEstudiantes: 2, totalCarreras: 4, totalMaterias: 3, isMock: true, dbError: 'ECONNREFUSED' });
    await dashboardPage.open();

    await expect(dashboardPage.previewBanner).toBeVisible();
    expect(await dashboardPage.statValue('Total de Estudiantes')).toBe(2);
  });

  test('shows empty states when there are no trends or activities', async ({ dashboardPage, mock }) => {
    await mock.json('/api/trends', []);
    await mock.json('/api/activities', []);
    await dashboardPage.open();

    await expect(dashboardPage.trendsEmpty).toBeVisible();
    await expect(dashboardPage.activitiesEmpty).toBeVisible();
  });

  test('if the API fails, the dashboard stays usable and shows zero totals', async ({ dashboardPage, mock }) => {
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
