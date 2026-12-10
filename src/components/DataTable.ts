import { Locator } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

/**
 * Listing table of a CRUD module. Each row's actions are icon-only buttons
 * without an accessible name: the first one edits and the last one deletes.
 */
export class DataTable extends BaseComponent {
  readonly headers: Locator;
  readonly rows: Locator;

  constructor(root: Locator) {
    super(root);
    this.headers = root.getByRole('columnheader');
    this.rows = root.locator('tbody tr');
  }

  async headerTexts(): Promise<string[]> {
    return (await this.headers.allInnerTexts()).map((t) => t.trim());
  }

  /**
   * Row with a cell containing the text as a whole word (IS101 does not match IS1010).
   * Evaluated per cell: a <tr>'s textContent concatenates the cells without separators.
   */
  row(text: string): Locator {
    const esc = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cell = this.root.page().locator('td').filter({ hasText: new RegExp(`(^|[^\\w-])${esc}($|[^\\w-])`) });
    return this.rows.filter({ has: cell });
  }

  editButton(text: string): Locator {
    return this.row(text).getByRole('button').first();
  }

  deleteButton(text: string): Locator {
    return this.row(text).getByRole('button').last();
  }

  /** Deletes a row by accepting the native `confirm()` the app triggers. */
  async deleteRow(text: string): Promise<string> {
    let message = '';
    this.page.once('dialog', async (dialog) => {
      message = dialog.message();
      await dialog.accept();
    });
    await this.deleteButton(text).click();
    await this.row(text).waitFor({ state: 'detached' });
    return message;
  }

  /** Dismisses the delete `confirm()`: the row must remain. */
  async dismissDelete(text: string): Promise<string> {
    // confirm() blocks the page: the dialog must be handled in a handler, not after the click.
    let message = '';
    this.page.once('dialog', async (dialog) => {
      message = dialog.message();
      await dialog.dismiss();
    });
    await this.deleteButton(text).click();
    return message;
  }
}
