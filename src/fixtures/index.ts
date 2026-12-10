import { test as base, expect } from '@playwright/test';
import { env } from '@config/env';
import { CarrerasApi, DashboardApi, EstudiantesApi, HttpClient, MateriasApi } from '@api/ResourceApis';
import { CarrerasPage, ConfigPage, DashboardPage, EstudiantesPage, MateriasPage } from '@pages/Pages';
import { ApiMocker } from '@mocks/ApiMocker';
import { DataRegistry } from '@utils/DataRegistry';

type Apis = {
  carrerasApi: CarrerasApi;
  materiasApi: MateriasApi;
  estudiantesApi: EstudiantesApi;
  dashboardApi: DashboardApi;
  http: HttpClient;
};

type Pages = {
  dashboardPage: DashboardPage;
  carrerasPage: CarrerasPage;
  materiasPage: MateriasPage;
  estudiantesPage: EstudiantesPage;
  configPage: ConfigPage;
};

type Support = {
  /** Gestor de datos de prueba con limpieza automática al terminar cada test. */
  data: DataRegistry;
  mock: ApiMocker;
  /** Falla el test si la página emite errores de JavaScript no controlados. */
  consoleErrors: string[];
  /** Auto-fixture: omite los tests @write si ALLOW_WRITE no está activo. */
  writeGuard: void;
};

/**
 * Inyección de dependencias con fixtures de Playwright: los tests declaran lo que
 * necesitan (`async ({ carrerasPage, data }) => ...`) y el ciclo de vida
 * (creación, limpieza) queda fuera de ellos.
 */
export const test = base.extend<Apis & Pages & Support>({
  writeGuard: [
    async ({}, use, testInfo) => {
      testInfo.skip(testInfo.tags.includes('@write') && !env.allowWrite, 'Escribe en el entorno: ejecutar con ALLOW_WRITE=true');
      await use();
    },
    { auto: true },
  ],

  carrerasApi: async ({ request }, use) => use(new CarrerasApi(request)),
  materiasApi: async ({ request }, use) => use(new MateriasApi(request)),
  estudiantesApi: async ({ request }, use) => use(new EstudiantesApi(request)),
  dashboardApi: async ({ request }, use) => use(new DashboardApi(request)),
  http: async ({ request }, use) => use(new HttpClient(request)),

  data: async ({ carrerasApi, materiasApi, estudiantesApi }, use) => {
    const registry = new DataRegistry(carrerasApi, materiasApi, estudiantesApi);
    await use(registry);
    await registry.cleanup();
  },

  mock: async ({ page }, use) => use(new ApiMocker(page)),

  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await use(errors);
  },

  dashboardPage: async ({ page }, use) => use(new DashboardPage(page)),
  carrerasPage: async ({ page }, use) => use(new CarrerasPage(page)),
  materiasPage: async ({ page }, use) => use(new MateriasPage(page)),
  estudiantesPage: async ({ page }, use) => use(new EstudiantesPage(page)),
  configPage: async ({ page }, use) => use(new ConfigPage(page)),
});

export { expect };
