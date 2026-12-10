import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { DataTable } from '@components/DataTable';
import { FormModal } from '@components/FormModal';

/**
 * Common template for the Carreras / Materias / Estudiantes modules:
 * add button + (search box) + table + form modal.
 */
export abstract class CrudPage extends BasePage {
  readonly table: DataTable;
  readonly modal: FormModal;
  readonly search: Locator;

  /** Getter: the subclass's abstract properties do not exist yet in the base constructor. */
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

  /** Submits the form and waits for the API response and the list refresh. */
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
