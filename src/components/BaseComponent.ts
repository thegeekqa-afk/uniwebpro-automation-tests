import { Locator, Page } from '@playwright/test';

/**
 * Page Component Object: encapsula un bloque reutilizable de la UI a partir de su raíz.
 * Los locators viven aquí; los tests nunca usan selectores directamente.
 */
export abstract class BaseComponent {
  constructor(readonly root: Locator) {}

  get page(): Page {
    return this.root.page();
  }
}
