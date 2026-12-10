import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { DataTable } from '@components/DataTable';
import { FormModal } from '@components/FormModal';

/**
 * Plantilla común de los módulos Carreras / Materias / Estudiantes:
 * botón de alta + (buscador) + tabla + modal de formulario.
 */
export abstract class CrudPage extends BasePage {
  readonly table: DataTable;
  readonly modal: FormModal;
  readonly search: Locator;

  /** Getter: las propiedades abstractas de la subclase no existen aún en el constructor base. */
  get addButton(): Locator {
    return this.main.getByRole('button', { name: this.addButtonName, exact: true });
  }

  protected abstract readonly addButtonName: string;
  protected abstract readonly apiPath: string;

  constructor(page: Page, searchPlaceholder?: string) {
    super(page);
    this.table = new DataTable(this.main.getByRole('table'));
    this.modal = new FormModal(page);
    this.search = searchPlaceholder ? this.main.getByPlaceholder(searchPlaceholder) : this.main.locator('input[type="search"]');
  }

  async openCreateForm(): Promise<FormModal> {
    await this.addButton.click();
    await this.modal.form.waitFor();
    return this.modal;
  }

  async openEditForm(rowText: string): Promise<FormModal> {
    await this.table.editButton(rowText).click();
    await this.modal.form.waitFor();
    return this.modal;
  }

  /** Envía el formulario y espera la respuesta de la API y el refresco del listado. */
  async submitAndWait(method: 'POST' | 'PUT' = 'POST') {
    const write = this.page.waitForResponse(
      (r) => new URL(r.url()).pathname.startsWith(this.apiPath) && r.request().method() === method,
    );
    await this.modal.submit();
    const response = await write;
    if (response.ok()) await this.waitForApi(this.apiPath).catch(() => undefined);
    return response;
  }

  async searchFor(text: string): Promise<void> {
    await this.search.fill(text);
  }
}
