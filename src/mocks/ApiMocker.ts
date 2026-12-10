import { Page, Route } from '@playwright/test';

type Body = unknown;

/**
 * Intercepts the API from the browser (page.route) to test UI states that
 * cannot be forced in the real environment: DB down, empty lists, 500 errors, latency.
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

  /** Responds to a write (POST/PUT/DELETE) without touching the real backend. */
  async write(path: string, method: 'POST' | 'PUT' | 'DELETE', body: Body, status: number): Promise<void> {
    await this.page.route(`**${path}`, async (route) => {
      if (route.request().method() !== method) return route.fallback();
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    });
  }
}
