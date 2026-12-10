import { Locator, Page, Response, test } from '@playwright/test';
import { Header, Sidebar } from '@components/Layout';

/**
 * Página base: layout compartido (sidebar + header + main) y utilidades comunes.
 * Cada página concreta declara su ruta, su título y qué endpoints debe esperar.
 */
export abstract class BasePage {
  readonly sidebar: Sidebar;
  readonly header: Header;
  readonly main: Locator;
  readonly heading: Locator;

  protected abstract readonly path: string;
  /** Endpoints que la vista consulta al montarse: se esperan en `open()`. */
  protected abstract readonly loads: string[];
  abstract readonly title: string;

  constructor(readonly page: Page) {
    this.sidebar = new Sidebar(page);
    this.header = new Header(page);
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 2 });
  }

  /** Navega y espera a que lleguen los datos de la vista. */
  async open(): Promise<this> {
    await test.step(`Abrir ${this.path}`, async () => {
      const responses = this.loads.map((p) => this.waitForApi(p));
      await this.page.goto(this.path);
      await Promise.all(responses);
      await this.waitForReady();
    });
    return this;
  }

  async waitForReady(): Promise<void> {
    await this.heading.filter({ hasText: this.title }).waitFor();
  }

  waitForApi(path: string, method = 'GET'): Promise<Response> {
    return this.page.waitForResponse((r) => new URL(r.url()).pathname === path && r.request().method() === method);
  }

  /** Ancho desbordado en px: >0 indica scroll horizontal no deseado. */
  async horizontalOverflow(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  }

  /** Detiene animaciones (framer-motion + CSS) para escaneos estables. */
  async freezeAnimations(): Promise<void> {
    await this.page.emulateMedia({ reducedMotion: 'reduce' });
    await this.page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
  }
}
