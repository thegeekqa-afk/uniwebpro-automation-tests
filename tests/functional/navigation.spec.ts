import { test, expect } from '@fixtures';
import { NavItem } from '@components/Layout';
import { APP } from '@config/env';
import { knownBug } from '@utils/knownBug';

const MODULES: { item: NavItem; path: string; heading: string }[] = [
  { item: 'Carreras', path: APP.routes.carreras, heading: 'Gestión de Carreras' },
  { item: 'Materias', path: APP.routes.materias, heading: 'Gestión de Materias' },
  { item: 'Estudiantes', path: APP.routes.estudiantes, heading: 'Registro de Estudiantes' },
  { item: 'Tablero', path: APP.routes.dashboard, heading: 'Resumen Corporativo' },
];

test.describe('Navegación y layout', { tag: '@functional' }, () => {
  test('la aplicación carga con título, marca y perfil sin errores de JavaScript', { tag: '@smoke' }, async ({ dashboardPage, page, consoleErrors }) => {
    await dashboardPage.open();

    await expect(page).toHaveTitle('UniwebPro - Gestión Universitaria');
    await expect(dashboardPage.sidebar.brand).toHaveText('UniwebPro');
    await expect(dashboardPage.sidebar.profileName).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('el menú lateral recorre todos los módulos y resalta el activo', async ({ dashboardPage, page }) => {
    await dashboardPage.open();

    for (const { item, path, heading } of MODULES) {
      await test.step(`Ir a ${item}`, async () => {
        await dashboardPage.sidebar.goTo(item);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(dashboardPage.heading).toHaveText(heading);
        await expect(dashboardPage.sidebar.link(item)).toHaveClass(/bg-blue-600/);
      });
    }
  });

  for (const { path, heading } of MODULES) {
    test(`acceso directo por URL a ${path} (deep link)`, async ({ page, dashboardPage }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(dashboardPage.heading).toHaveText(heading);
    });
  }

  test('atrás/adelante del navegador mantiene la vista correcta', async ({ dashboardPage, carrerasPage, page }) => {
    await dashboardPage.open();
    await dashboardPage.sidebar.goTo('Carreras');
    await expect(carrerasPage.heading).toHaveText(carrerasPage.title);

    await page.goBack();
    await expect(dashboardPage.heading).toHaveText(dashboardPage.title);
    await page.goForward();
    await expect(carrerasPage.heading).toHaveText(carrerasPage.title);
  });

  test('el enlace Configuración abre una vista con contenido', async ({ configPage, page }) => {
    knownBug('UWP-008');
    await configPage.open();
    await configPage.sidebar.goTo('Configuración');
    await expect(page).toHaveURL(/\/config$/);
    await expect(configPage.main).not.toBeEmpty({ timeout: 3_000 });
  });
});
