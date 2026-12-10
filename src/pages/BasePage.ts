import { Locator, Page, Response, test } from '@playwright/test';
import { Header, Sidebar } from '@components/Layout';

/**
 * Base page: shared layout (sidebar + header + main) and common helpers.
 * Each concrete page declares its route, its title and which endpoints to wait for.
 */
export abstract class BasePage {
  readonly sidebar: Sidebar;
  readonly header: Header;
  readonly main: Locator;
  readonly heading: Locator;

  protected abstract readonly path: string;
  /** Endpoints the view requests on mount: `open()` waits for them. */
  protected abstract readonly loads: string[];
  abstract readonly title: string;

  constructor(readonly page: Page) {
    this.sidebar = new Sidebar(page);
    this.header = new Header(page);
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 2 });
  }

  /** Navigates and waits for the view's data to arrive. */
  async open(): Promise<this> {
    await test.step(`Open ${this.path}`, async () => {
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

  /** Overflowing width in px: >0 means unwanted horizontal scrolling. */
  async horizontalOverflow(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  }

  /** Stops animations (framer-motion + CSS) for stable scans. */
  async freezeAnimations(): Promise<void> {
    await this.page.emulateMedia({ reducedMotion: 'reduce' });
    await this.page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
  }
}
