import { Locator, Page } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

export type FieldValue = string | number | { option: string };

/**
 * Create/edit modal. The <label> elements have no `for`, so a field is located as the
 * next sibling of its label (structure `div > label + input|select|textarea`).
 * That structural dependency is isolated here.
 */
export class FormModal extends BaseComponent {
  readonly title: Locator;
  readonly form: Locator;
  readonly closeButton: Locator;
  readonly cancelButton: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    // The modal overlay is the only `div.fixed.inset-0` that contains a form.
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

  /** Native HTML5 validation message of the field (empty if valid). */
  async validationMessage(label: string): Promise<string> {
    return this.field(label).evaluate((el) => (el as HTMLInputElement).validationMessage);
  }

  async isValid(): Promise<boolean> {
    return this.form.evaluate((f) => (f as HTMLFormElement).checkValidity());
  }
}

/** Floating notification (Students only); disappears after 3 s. */
export class Toast extends BaseComponent {
  constructor(page: Page) {
    super(page.locator('div.fixed.top-4'));
  }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
