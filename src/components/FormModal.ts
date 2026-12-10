import { Locator, Page } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

export type FieldValue = string | number | { option: string };

/**
 * Modal de alta/edición. Los <label> no tienen `for`, así que un campo se ubica como el
 * hermano siguiente de su label (estructura `div > label + input|select|textarea`).
 * Esa dependencia estructural queda aislada aquí.
 */
export class FormModal extends BaseComponent {
  readonly title: Locator;
  readonly form: Locator;
  readonly closeButton: Locator;
  readonly cancelButton: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    // El overlay del modal es el único `div.fixed.inset-0` que contiene un formulario.
    super(page.locator('div.fixed.inset-0').filter({ has: page.locator('form') }));
    this.title = this.root.getByRole('heading', { level: 3 });
    this.form = this.root.locator('form');
    this.closeButton = this.root.locator('h3 + button');
    this.cancelButton = this.form.getByRole('button', { name: 'Cancelar' });
    this.submitButton = this.form.locator('button[type="submit"]');
  }

  field(label: string): Locator {
    return this.form
      .locator('label')
      .filter({ hasText: new RegExp(`^\\s*${escapeRegExp(label)}\\s*\\*?\\s*$`) })
      .locator('xpath=following-sibling::*[self::input or self::select or self::textarea][1]');
  }

  async fill(values: Record<string, FieldValue | undefined>): Promise<void> {
    for (const [label, value] of Object.entries(values)) {
      if (value === undefined) continue;
      const field = this.field(label);
      if (typeof value === 'object') await field.selectOption({ label: value.option });
      else if ((await field.evaluate((el) => el.tagName)) === 'SELECT') await field.selectOption(String(value));
      else await field.fill(String(value));
    }
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  /** Mensaje de validación nativa HTML5 del campo (vacío si es válido). */
  async validationMessage(label: string): Promise<string> {
    return this.field(label).evaluate((el) => (el as HTMLInputElement).validationMessage);
  }

  async isValid(): Promise<boolean> {
    return this.form.evaluate((f) => (f as HTMLFormElement).checkValidity());
  }
}

/** Notificación flotante (solo en Estudiantes); desaparece a los 3 s. */
export class Toast extends BaseComponent {
  constructor(page: Page) {
    super(page.locator('div.fixed.top-4'));
  }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
