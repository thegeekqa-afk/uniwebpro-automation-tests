import { test, expect } from '@fixtures';
import { knownBug } from '@utils/knownBug';

/**
 * Smoke de compatibilidad: se ejecuta en Chromium, Firefox, WebKit, Pixel 7 e iPhone 15
 * (proyectos cross-* de playwright.config.ts). Solo lectura: no modifica datos.
 */
test.describe('Compatibilidad entre navegadores y dispositivos', { tag: '@cross-browser' }, () => {
  test('el Tablero renderiza totales, tendencias y actividades', { tag: '@smoke' }, async ({ dashboardPage, consoleErrors }) => {
    await dashboardPage.open();

    expect(await dashboardPage.statValue('Total de Estudiantes')).toBeGreaterThan(0);
    await expect(dashboardPage.trendsCard).toContainText('%');
    await expect(dashboardPage.activityTitles.first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  for (const view of ['carrerasPage', 'materiasPage', 'estudiantesPage'] as const) {
    test(`${view}: la tabla carga y el formulario abre y cierra`, async ({ carrerasPage, materiasPage, estudiantesPage }) => {
      const target = { carrerasPage, materiasPage, estudiantesPage }[view];
      await target.open();

      await expect(target.table.rows.first()).toBeVisible();
      const modal = await target.openCreateForm();
      await expect(modal.submitButton).toBeVisible();
      await modal.cancelButton.click();
      await expect(modal.form).toBeHidden();
    });
  }

  test('los controles nativos (date, email, number) funcionan en el formulario', async ({ estudiantesPage }) => {
    await estudiantesPage.open();
    const modal = await estudiantesPage.openCreateForm();

    await modal.fill({ 'Fecha de Nacimiento': '2001-02-03', 'Correo Electrónico': 'no-valido' });
    await expect(modal.field('Fecha de Nacimiento')).toHaveValue('2001-02-03');
    expect(await modal.validationMessage('Correo Electrónico')).not.toBe('');
  });

  test('la búsqueda de estudiantes filtra en todos los motores', async ({ estudiantesPage }) => {
    await estudiantesPage.open();
    await estudiantesPage.searchFor('zzz-no-existe-zzz');
    await expect(estudiantesPage.emptyState).toBeVisible();
  });

  test('el diseño no genera scroll horizontal', async ({ dashboardPage, carrerasPage }) => {
    await dashboardPage.open();
    expect.soft(await dashboardPage.horizontalOverflow(), 'Tablero').toBeLessThanOrEqual(1);
    await carrerasPage.open();
    expect(await carrerasPage.horizontalOverflow(), 'Carreras').toBeLessThanOrEqual(1);
  });

  test('hay navegación disponible entre módulos en cualquier tamaño de pantalla', async ({ dashboardPage, page, isMobile }) => {
    knownBug('UWP-009', isMobile);
    await dashboardPage.open();

    if (await dashboardPage.header.mobileMenuButton.isVisible()) await dashboardPage.header.mobileMenuButton.click();
    await expect(page.getByRole('link', { name: 'Carreras', exact: true })).toBeVisible({ timeout: 3_000 });
  });
});
