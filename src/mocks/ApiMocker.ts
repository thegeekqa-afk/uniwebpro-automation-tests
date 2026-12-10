import { Page, Route } from '@playwright/test';

type Body = unknown;

/**
 * Intercepta la API desde el navegador (page.route) para probar estados de la UI que
 * no se pueden forzar en el entorno real: BD caída, listas vacías, errores 500, latencia.
 */
export class ApiMocker {
  constructor(private readonly page: Page) {}

  async json(path: string, body: Body, status = 200, delayMs = 0): Promise<void> {
    await this.page.route(`**${path}`, async (route: Route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    });
  }

  async serverError(path: string, message = 'Simulated failure'): Promise<void> {
    await this.json(path, { error: message }, 500);
  }

  async abort(path: string): Promise<void> {
    await this.page.route(`**${path}`, (route) => route.abort('failed'));
  }

  /** Responde a una escritura (POST/PUT/DELETE) sin tocar el backend real. */
  async write(path: string, method: 'POST' | 'PUT' | 'DELETE', body: Body, status: number): Promise<void> {
    await this.page.route(`**${path}`, async (route) => {
      if (route.request().method() !== method) return route.fallback();
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    });
  }
}
