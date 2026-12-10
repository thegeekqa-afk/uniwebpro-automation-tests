import { test, expect } from '@fixtures';
import { knownBug } from '@utils/knownBug';

/**
 * Compatibility smoke: runs on Chromium, Firefox, WebKit, Pixel 7 and iPhone 15
 * (cross-* projects in playwright.config.ts). Read-only: does not modify data.
 */
test.describe('Cross-browser and cross-device compatibility', { tag: '@cross-browser' }, () => {
  test('the Dashboard renders totals, trends and activities', { tag: '@smoke' }, async ({ dashboardPage, consoleErrors }) => {
    await dashboardPage.open();

    expect(await dashboardPage.statValue('Total de Estudiantes')).toBeGreaterThan(0);
    await expect(dashboardPage.trendsCard).toContainText('%');
    await expect(dashboardPage.activityTitles.first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  for (const view of ['carrerasPage', 'materiasPage', 'estudiantesPage'] as const) {
    test(`${view}: the table loads and the form opens and closes`, async ({ carrerasPage, materiasPage, estudiantesPage }) => {
      const target = { carrerasPage, materiasPage, estudiantesPage }[view];
      await target.open();

      await expect(target.table.rows.first()).toBeVisible();
      const modal = await target.openCreateForm();
      await expect(modal.submitButton).toBeVisible();
      await modal.cancelButton.click();
      await expect(modal.form).toBeHidden();
    });
  }

  test('native controls (date, email, number) work in the form', async ({ estudiantesPage }) => {
    await estudiantesPage.open();
    const modal = await estudiantesPage.openCreateForm();

    await modal.fill({ 'Fecha de Nacimiento': '2001-02-03', 'Correo Electrónico': 'not-valid' });
    await expect(modal.field('Fecha de Nacimiento')).toHaveValue('2001-02-03');
    expect(await modal.validationMessage('Correo Electrónico')).not.toBe('');
  });

  test('student search filters on every engine', async ({ estudiantesPage }) => {
    await estudiantesPage.open();
    await estudiantesPage.searchFor('zzz-does-not-exist-zzz');
    await expect(estudiantesPage.emptyState).toBeVisible();
  });

  test('the layout does not cause horizontal scrolling', async ({ dashboardPage, carrerasPage }) => {
    await dashboardPage.open();
    expect.soft(await dashboardPage.horizontalOverflow(), 'Dashboard').toBeLessThanOrEqual(1);
    await carrerasPage.open();
    expect(await carrerasPage.horizontalOverflow(), 'Programs').toBeLessThanOrEqual(1);
  });

  test('navigation between modules is available at any screen size', async ({ dashboardPage, page, isMobile }) => {
    knownBug('UWP-009', isMobile);
    await dashboardPage.open();

    if (await dashboardPage.header.mobileMenuButton.isVisible()) await dashboardPage.header.mobileMenuButton.click();
    await expect(page.getByRole('link', { name: 'Carreras', exact: true })).toBeVisible({ timeout: 3_000 });
  });
});
