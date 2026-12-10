import { test, expect } from '@fixtures';
import { CarrerasPage } from '@pages/Pages';
import { aCarrera } from '@builders/index';
import { knownBug } from '@utils/knownBug';

const F = CarrerasPage.F;

test.describe('Programs management (Gestión de Carreras)', { tag: '@functional' }, () => {
  test('the table lists every program from the API with its columns', { tag: '@smoke' }, async ({ carrerasPage }) => {
    const apiResponse = carrerasPage.waitForApi('/api/carreras');
    await carrerasPage.open();
    const carreras: { codigo: string; nombre: string; duracion_semestres: number }[] = await (await apiResponse).json();

    expect(await carrerasPage.table.headerTexts()).toEqual(['Nombre', 'Código', 'Facultad', 'Estado', 'Acciones']);
    await expect(carrerasPage.table.rows).toHaveCount(carreras.length);
    const sample = carreras[0];
    await expect(carrerasPage.table.row(sample.codigo)).toContainText(`${sample.duracion_semestres} semestres`);
  });

  test('the search box filters the table by name', async ({ carrerasPage }) => {
    knownBug('UWP-006');
    await carrerasPage.open();
    const firstName = (await carrerasPage.table.rows.first().locator('td').first().innerText()).split('\n')[0];

    await carrerasPage.searchFor(firstName);
    await expect(carrerasPage.table.rows).toHaveCount(1, { timeout: 3_000 });
  });

  test.describe('form', () => {
    test('opens in create mode with default values and closes with Cancel or the X', async ({ carrerasPage }) => {
      await carrerasPage.open();
      const modal = await carrerasPage.openCreateForm();

      await expect(modal.title).toHaveText('Nueva Carrera');
      await expect(modal.field(F.duracion)).toHaveValue('10');
      await expect(modal.field(F.estado)).toHaveValue('activa');
      await expect(modal.submitButton).toHaveText('Registrar');

      await modal.cancelButton.click();
      await expect(modal.form).toBeHidden();

      await carrerasPage.openCreateForm();
      await modal.closeButton.click();
      await expect(modal.form).toBeHidden();
    });

    test('required fields block submission without calling the API', async ({ carrerasPage, page }) => {
      await carrerasPage.open();
      const modal = await carrerasPage.openCreateForm();
      let posted = false;
      page.on('request', (r) => r.method() === 'POST' && r.url().includes('/api/carreras') && (posted = true));

      await modal.submit();

      expect(await modal.isValid()).toBe(false);
      for (const label of [F.nombre, F.codigo, F.facultad]) {
        expect.soft(await modal.validationMessage(label), label).not.toBe('');
      }
      await expect(modal.form).toBeVisible();
      expect(posted).toBe(false);
    });

    test('a server error is reported in the UI, not with alert()', { tag: '@mock' }, async ({ carrerasPage, mock, page }) => {
      knownBug('UWP-015');
      await mock.write('/api/carreras', 'POST', { error: "Duplicate entry 'IS101' for key 'codigo'" }, 500);
      await carrerasPage.open();
      const modal = await carrerasPage.openCreateForm();
      await modal.fill({ [F.nombre]: 'Duplicate', [F.codigo]: 'IS101', [F.facultad]: 'QA' });

      const dialog = page.waitForEvent('dialog', { timeout: 3_000 }).catch(() => null);
      await modal.submit();
      const nativeAlert = await dialog;
      await nativeAlert?.dismiss();

      await expect(modal.form).toBeVisible();
      expect(nativeAlert?.message(), 'the error should not be shown with a native alert()').toBeUndefined();
      await expect(carrerasPage.main.getByText(/Duplicate entry|ya existe/i)).toBeVisible();
    });
  });

  test.describe('CRUD through the UI', { tag: '@write' }, () => {
    test('register a new program', async ({ carrerasPage, carrerasApi, data }) => {
      const input = aCarrera().with({ duracion_semestres: 8 }).build();
      await carrerasPage.open();
      const modal = await carrerasPage.openCreateForm();

      await modal.fill({
        [F.nombre]: input.nombre,
        [F.codigo]: input.codigo,
        [F.duracion]: input.duracion_semestres,
        [F.facultad]: input.facultad,
        [F.descripcion]: input.descripcion,
        [F.estado]: { option: 'Activa' },
      });
      const response = await carrerasPage.submitAndWait('POST');
      data.track('carreras', (await response.json()).id);

      expect(response.status()).toBe(201);
      await expect(modal.form).toBeHidden();
      await expect(carrerasPage.table.row(input.codigo)).toContainText(input.nombre);
      await expect(carrerasPage.table.row(input.codigo)).toContainText('8 semestres');
      expect(await carrerasApi.findByCodigo(input.codigo)).toMatchObject(input);
    });

    test('editing an existing program prefills its data and saves the changes', async ({ carrerasPage, carrerasApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      await carrerasPage.open();

      const modal = await carrerasPage.openEditForm(carrera.codigo);
      await expect(modal.title).toHaveText('Editar Carrera');
      await expect(modal.field(F.nombre)).toHaveValue(carrera.nombre);
      await expect(modal.submitButton).toHaveText('Actualizar');

      await modal.fill({ [F.facultad]: 'QA Faculty Edited', [F.estado]: { option: 'Inactiva' } });
      const response = await carrerasPage.submitAndWait('PUT');

      expect(response.status()).toBe(200);
      await expect(carrerasPage.table.row(carrera.codigo)).toContainText('QA Faculty Edited');
      await expect(carrerasPage.table.row(carrera.codigo)).toContainText('Inactiva');
      expect(await carrerasApi.findById(carrera.id)).toMatchObject({ facultad: 'QA Faculty Edited', estado: 'inactiva' });
    });

    test('delete asks for confirmation; cancel keeps the row and accept deletes it', async ({ carrerasPage, carrerasApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      await carrerasPage.open();

      const message = await carrerasPage.table.dismissDelete(carrera.codigo);
      expect(message).toBe('¿Estás seguro de eliminar esta carrera?');
      await expect(carrerasPage.table.row(carrera.codigo)).toBeVisible();

      await carrerasPage.table.deleteRow(carrera.codigo);
      await expect(carrerasPage.table.row(carrera.codigo)).toHaveCount(0);
      expect(await carrerasApi.findById(carrera.id)).toBeUndefined();
    });
  });
});
