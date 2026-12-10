import { test, expect } from '@fixtures';
import { EstudiantesPage } from '@pages/Pages';
import { aCarrera, anEstudiante } from '@builders/index';
import { APP } from '@config/env';
import { knownBug } from '@utils/knownBug';

const F = EstudiantesPage.F;

test.describe('Registro de Estudiantes', { tag: '@functional' }, () => {
  test('la tabla lista todos los estudiantes de la API', { tag: '@smoke' }, async ({ estudiantesPage }) => {
    const apiResponse = estudiantesPage.waitForApi('/api/estudiantes');
    await estudiantesPage.open();
    const estudiantes: unknown[] = await (await apiResponse).json();

    expect(await estudiantesPage.table.headerTexts()).toEqual(['Estudiante', 'Documento', 'Carrera', 'Contacto', 'Acciones']);
    await expect(estudiantesPage.table.rows).toHaveCount(estudiantes.length);
  });

  test.describe('búsqueda', () => {
    test('filtra por nombre sin distinguir mayúsculas', async ({ estudiantesPage, estudiantesApi }) => {
      const target = (await estudiantesApi.all()).at(-1)!;
      const nombre = `${target.nombres} ${target.apellidos}`;
      await estudiantesPage.open();

      await estudiantesPage.searchFor(nombre.toUpperCase());

      const rows = estudiantesPage.table.rows;
      await expect(rows.first()).toBeVisible();
      for (const text of await rows.allInnerTexts()) expect.soft(text.toLowerCase().replace(/\s+/g, ' ')).toContain(nombre.toLowerCase());
      await expect(estudiantesPage.table.row(target.numero_documento).first()).toBeVisible();
    });

    test('filtra por número de documento', async ({ estudiantesPage, estudiantesApi }) => {
      const target = (await estudiantesApi.all())[0];
      await estudiantesPage.open();

      await estudiantesPage.searchFor(target.numero_documento);
      await expect(estudiantesPage.table.row(target.numero_documento).first()).toBeVisible();
      for (const text of await estudiantesPage.table.rows.allInnerTexts()) expect.soft(text).toContain(target.numero_documento);
    });

    test('sin coincidencias muestra el estado vacío', async ({ estudiantesPage }) => {
      await estudiantesPage.open();
      await estudiantesPage.searchFor('zzz-no-existe-zzz');
      await expect(estudiantesPage.emptyState).toBeVisible();
    });
  });

  test.describe('formulario', () => {
    test('ofrece los tipos de documento y todas las carreras', async ({ estudiantesPage }) => {
      // Oráculo: la respuesta que recibió la propia página (otros tests pueden crear carreras en paralelo).
      const carrerasResponse = estudiantesPage.waitForApi('/api/carreras');
      await estudiantesPage.open();
      const carreras: unknown[] = await (await carrerasResponse).json();
      const modal = await estudiantesPage.openCreateForm();

      await expect(modal.title).toHaveText('Registro de Estudiante');
      await expect(modal.field(F.tipoDoc).locator('option')).toHaveText([...APP.tiposDocumento]);
      await expect(modal.field(F.carrera).locator('option')).toHaveCount(carreras.length + 1);
    });

    test('valida obligatorios y formato de correo de forma nativa', async ({ estudiantesPage }) => {
      await estudiantesPage.open();
      const modal = await estudiantesPage.openCreateForm();

      await modal.submit();
      for (const label of [F.nombres, F.apellidos, F.numeroDoc, F.correo, F.carrera]) {
        expect.soft(await modal.validationMessage(label), label).not.toBe('');
      }

      await modal.fill({ [F.correo]: 'correo-invalido' });
      expect(await modal.validationMessage(F.correo)).not.toBe('');
      await expect(modal.form).toBeVisible();
    });

    test('rechaza fechas de nacimiento futuras', async ({ estudiantesPage }) => {
      knownBug('UWP-016');
      await estudiantesPage.open();
      const modal = await estudiantesPage.openCreateForm();

      await modal.fill({ [F.nacimiento]: '2099-12-31' });
      expect(await modal.validationMessage(F.nacimiento)).not.toBe('');
    });

    test('muestra la vista previa de la foto al ingresar una URL', async ({ estudiantesPage }) => {
      await estudiantesPage.open();
      const modal = await estudiantesPage.openCreateForm();

      await modal.fill({ [F.foto]: 'https://uniwebpro.geekqa.net/favicon.ico' });
      await expect(modal.form.getByRole('img', { name: 'preview' })).toBeVisible();
    });

    test('un error del servidor se informa con una notificación', { tag: '@mock' }, async ({ estudiantesPage, mock, carrerasApi }) => {
      const carrera = (await carrerasApi.all())[0];
      await mock.write('/api/estudiantes', 'POST', { error: "Duplicate entry '123' for key 'numero_documento'" }, 500);
      await estudiantesPage.open();
      const modal = await estudiantesPage.openCreateForm();
      const e = anEstudiante().build();

      await modal.fill({
        [F.nombres]: e.nombres,
        [F.apellidos]: e.apellidos,
        [F.numeroDoc]: '123',
        [F.correo]: e.correo,
        [F.carrera]: { option: carrera.nombre },
      });
      await modal.submit();

      await expect(estudiantesPage.toast.root).toContainText('Duplicate entry');
      await expect(modal.form).toBeVisible();
      await expect(estudiantesPage.toast.root).toBeHidden({ timeout: 5_000 });
    });
  });

  test.describe('CRUD desde la UI', { tag: '@write' }, () => {
    test('registrar un estudiante muestra notificación de éxito', async ({ estudiantesPage, estudiantesApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      const e = anEstudiante(carrera.id).build();
      await estudiantesPage.open();
      const modal = await estudiantesPage.openCreateForm();

      await modal.fill({
        [F.nombres]: e.nombres,
        [F.apellidos]: e.apellidos,
        [F.tipoDoc]: { option: 'Pasaporte' },
        [F.numeroDoc]: e.numero_documento,
        [F.correo]: e.correo,
        [F.telefono]: e.telefono,
        [F.nacimiento]: e.fecha_nacimiento,
        [F.carrera]: { option: carrera.nombre },
        [F.direccion]: e.direccion,
      });
      const response = await estudiantesPage.submitAndWait('POST');
      data.track('estudiantes', (await response.json()).id);

      expect(response.status()).toBe(201);
      await expect(estudiantesPage.toast.root).toHaveText('Estudiante registrado con éxito');
      await expect(estudiantesPage.table.row(e.numero_documento)).toContainText(carrera.nombre);
      expect(await estudiantesApi.findByDocumento(e.numero_documento)).toMatchObject({
        tipo_documento: 'Pasaporte',
        correo: e.correo,
        carrera_id: carrera.id,
      });
    });

    test('editar un estudiante precarga sus datos y guarda los cambios', async ({ estudiantesPage, estudiantesApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      const e = await data.createEstudiante(anEstudiante(carrera.id).build());
      await estudiantesPage.open();

      const modal = await estudiantesPage.openEditForm(e.numero_documento);
      await expect(modal.title).toHaveText('Editar Estudiante');
      await expect(modal.field(F.correo)).toHaveValue(e.correo);
      await expect(modal.submitButton).toHaveText('Guardar Cambios');

      await modal.fill({ [F.telefono]: '3115550000' });
      const response = await estudiantesPage.submitAndWait('PUT');

      expect(response.status()).toBe(200);
      await expect(estudiantesPage.toast.root).toHaveText('Estudiante actualizado con éxito');
      expect((await estudiantesApi.findById(e.id))?.telefono).toBe('3115550000');
    });

    test('al editar, la fecha de nacimiento se muestra precargada', async ({ estudiantesPage, data }) => {
      knownBug('UWP-012');
      const carrera = await data.createCarrera(aCarrera().build());
      const e = await data.createEstudiante(anEstudiante(carrera.id).build());
      await estudiantesPage.open();

      const modal = await estudiantesPage.openEditForm(e.numero_documento);
      await expect(modal.field(F.nacimiento)).toHaveValue(e.fecha_nacimiento!, { timeout: 3_000 });
    });

    test('eliminar un estudiante tras confirmar muestra notificación', async ({ estudiantesPage, estudiantesApi, data }) => {
      const carrera = await data.createCarrera(aCarrera().build());
      const e = await data.createEstudiante(anEstudiante(carrera.id).build());
      await estudiantesPage.open();

      const message = await estudiantesPage.table.deleteRow(e.numero_documento);

      expect(message).toBe('¿Está seguro de eliminar a este estudiante de la base de datos?');
      await expect(estudiantesPage.toast.root).toHaveText('Estudiante eliminado con éxito');
      expect(await estudiantesApi.findById(e.id)).toBeUndefined();
    });
  });
});
