import { test, expect } from '@fixtures';
import { MateriasPage } from '@pages/Pages';
import { aCarrera, aMateria } from '@builders/index';
import { knownBug } from '@utils/knownBug';

const F = MateriasPage.F;

test.describe('Gestión de Materias', { tag: '@functional' }, () => {
  test('la tabla lista las materias de la API con el nombre de su carrera', { tag: '@smoke' }, async ({ materiasPage }) => {
    const apiResponse = materiasPage.waitForApi('/api/materias');
    await materiasPage.open();
    const materias: { codigo: string; carrera_nombre: string; creditos: number }[] = await (await apiResponse).json();

    expect(await materiasPage.table.headerTexts()).toEqual(['Nombre', 'Código', 'Créditos', 'Carrera', 'Acciones']);
    await expect(materiasPage.table.rows).toHaveCount(materias.length);
    const sample = materias[materias.length - 1];
    await expect(materiasPage.table.row(sample.codigo)).toContainText(sample.carrera_nombre);
  });

  test('el selector de Carrera ofrece todas las carreras y es obligatorio', async ({ materiasPage }) => {
    // Oráculo: la respuesta que recibió la propia página (otros tests pueden crear carreras en paralelo).
    const carrerasResponse = materiasPage.waitForApi('/api/carreras');
    await materiasPage.open();
    const carreras: unknown[] = await (await carrerasResponse).json();
    const modal = await materiasPage.openCreateForm();

    await expect(modal.title).toHaveText('Nueva Materia');
    await expect(modal.field(F.carrera).locator('option')).toHaveCount(carreras.length + 1);
    await modal.fill({ [F.nombre]: 'Sin carrera', [F.codigo]: 'X1' });
    await modal.submit();
    expect(await modal.validationMessage(F.carrera)).not.toBe('');
    await expect(modal.form).toBeVisible();
  });

  test('el botón Editar abre el formulario de edición', async ({ materiasPage }) => {
    knownBug('UWP-007');
    await materiasPage.open();
    const codigo = (await materiasPage.table.rows.first().locator('td').nth(1).innerText()).trim();

    await materiasPage.table.editButton(codigo).click();
    await expect(materiasPage.modal.form).toBeVisible({ timeout: 3_000 });
  });

  test.describe('CRUD desde la UI', { tag: '@write' }, () => {
    test('registrar una materia asociada a una carrera', async ({ materiasPage, materiasApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      const input = aMateria(carrera.id).with({ creditos: 3, semestre: 2 }).build();
      await materiasPage.open();
      const modal = await materiasPage.openCreateForm();

      await modal.fill({
        [F.nombre]: input.nombre,
        [F.codigo]: input.codigo,
        [F.creditos]: input.creditos,
        [F.semestre]: input.semestre,
        [F.carrera]: { option: carrera.nombre },
        [F.descripcion]: input.descripcion,
      });
      const response = await materiasPage.submitAndWait('POST');
      data.track('materias', (await response.json()).id);

      expect(response.status()).toBe(201);
      await expect(materiasPage.table.row(input.codigo)).toContainText(carrera.nombre);
      expect(await materiasApi.findByCodigo(input.codigo)).toMatchObject({ ...input, carrera_id: carrera.id });
    });

    test('eliminar una materia tras confirmar', async ({ materiasPage, materiasApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      const materia = await data.createMateria(aMateria(carrera.id).build());
      await materiasPage.open();

      expect(await materiasPage.table.deleteRow(materia.codigo)).toBe('¿Eliminar materia?');
      expect(await materiasApi.findById(materia.id)).toBeUndefined();
    });
  });
});
