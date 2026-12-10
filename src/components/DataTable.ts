import { Locator } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

/**
 * Tabla de listado de un módulo CRUD. Las acciones de cada fila son botones de solo
 * ícono sin nombre accesible: el primero edita y el último elimina.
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
   * Fila con una celda que contiene el texto como palabra completa (IS101 no coincide con IS1010).
   * Se evalúa por celda: el textContent de un <tr> concatena las celdas sin separadores.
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

  /** Elimina una fila aceptando el `confirm()` nativo que dispara la app. */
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

  /** Cancela el `confirm()` de eliminación: la fila debe permanecer. */
  async dismissDelete(text: string): Promise<string> {
    // confirm() bloquea la página: el diálogo debe atenderse en un handler, no después del click.
    let message = '';
    this.page.once('dialog', async (dialog) => {
      message = dialog.message();
      await dialog.dismiss();
    });
    await this.deleteButton(text).click();
    return message;
  }
}
