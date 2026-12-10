import { Locator, Page } from '@playwright/test';

/**
 * Page Component Object: encapsulates a reusable UI block starting from its root.
 * Locators live here; tests never use selectors directly.
 */
export abstract class BaseComponent {
  constructor(readonly root: Locator) {}

  get page(): Page {
    return this.root.page();
  }
}
