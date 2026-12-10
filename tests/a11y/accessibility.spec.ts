import { test, expect } from '@fixtures';
import { scanA11y, summarize } from '@utils/a11y';
import { knownBug } from '@utils/knownBug';

test.describe('WCAG 2.2 AA accessibility (axe-core)', { tag: '@a11y' }, () => {
  const VIEWS = ['dashboardPage', 'carrerasPage', 'materiasPage', 'estudiantesPage'] as const;
  const CRUD = ['carrerasPage', 'materiasPage', 'estudiantesPage'] as const;

  for (const view of VIEWS) {
    test(`${view}: no critical/serious violations outside the baseline`, { tag: view === 'dashboardPage' ? '@smoke' : [] }, async ({ dashboardPage, carrerasPage, materiasPage, estudiantesPage }, testInfo) => {
      const target = { dashboardPage, carrerasPage, materiasPage, estudiantesPage }[view];
      await target.open();
      await target.freezeAnimations();

      const report = await scanA11y(target.page, testInfo);
      expect(report.blocking, summarize(report.blocking).join('\n')).toEqual([]);
    });
  }

  for (const view of CRUD) {
    test(`${view}: the form modal has no violations outside the baseline`, async ({ carrerasPage, materiasPage, estudiantesPage }, testInfo) => {
      const target = { carrerasPage, materiasPage, estudiantesPage }[view];
      await target.open();
      await target.freezeAnimations();
      await target.openCreateForm();

      const report = await scanA11y(target.page, testInfo, { include: 'form' });
      expect(report.blocking, summarize(report.blocking).join('\n')).toEqual([]);
    });
  }

  test.describe('automated manual checks', () => {
    test('every button has an accessible name', async ({ carrerasPage }) => {
      knownBug('UWP-018');
      await carrerasPage.open();
      const unnamed = await carrerasPage.page.locator('button').evaluateAll((buttons) =>
        buttons.filter((b) => !(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent?.trim())).length,
      );
      expect(unnamed, 'buttons without an accessible name').toBe(0);
    });

    test('form fields can be located by their label', async ({ estudiantesPage }) => {
      knownBug('UWP-019');
      await estudiantesPage.open();
      await estudiantesPage.openCreateForm();
      await expect(estudiantesPage.page.getByLabel('Correo Electrónico')).toBeVisible({ timeout: 2_000 });
    });

    test('the active module link exposes aria-current="page"', async ({ carrerasPage }) => {
      knownBug('UWP-017');
      await carrerasPage.open();
      await expect(carrerasPage.sidebar.link('Carreras')).toHaveAttribute('aria-current', 'page', { timeout: 2_000 });
    });

    test('the document declares Spanish as its language', async ({ dashboardPage, page }) => {
      knownBug('UWP-020');
      await dashboardPage.open();
      await expect(page.locator('html')).toHaveAttribute('lang', /^es/, { timeout: 2_000 });
    });

    test('the heading structure is hierarchical (h1 → h2 → h3)', async ({ dashboardPage, page }) => {
      await dashboardPage.open();
      const levels = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
      expect(levels.filter((l) => l === 1)).toHaveLength(1);
      for (let i = 1; i < levels.length; i++) expect.soft(levels[i] - levels[i - 1], `jump from h${levels[i - 1]} to h${levels[i]}`).toBeLessThanOrEqual(1);
    });

    test('the primary button is reachable with Tab and Enter opens the form', async ({ carrerasPage, page }) => {
      await carrerasPage.open();

      let focused = '';
      for (let i = 0; i < 20 && focused !== 'Agregar Carrera'; i++) {
        await page.keyboard.press('Tab');
        focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.innerText?.trim() ?? '');
      }
      expect(focused).toBe('Agregar Carrera');

      await page.keyboard.press('Enter');
      await expect(carrerasPage.modal.form).toBeVisible();
    });

    test('the focused element has a visible focus indicator', async ({ carrerasPage, page }) => {
      await carrerasPage.open();
      await carrerasPage.search.focus();
      await page.keyboard.press('Tab'); // keyboard focus on a real control
      const focus = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        return { tag: el.tagName, visible: (s.outlineStyle !== 'none' && s.outlineWidth !== '0px') || s.boxShadow !== 'none' };
      });
      expect(focus.visible, `focus without a visible indicator on <${focus.tag}>`).toBe(true);
    });

    test('respects prefers-reduced-motion', async ({ dashboardPage, page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await dashboardPage.open();
      // With reduced motion, content must be visible without relying on animations.
      await expect(dashboardPage.heading).toBeVisible();
      await expect(dashboardPage.heading).toHaveCSS('opacity', '1');
    });
  });
});
