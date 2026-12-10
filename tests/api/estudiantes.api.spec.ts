import { test, expect } from '@fixtures';
import { aCarrera, anEstudiante } from '@builders/index';
import { knownBug } from '@utils/knownBug';

test.describe('Students API /api/estudiantes', { tag: ['@api'] }, () => {
  test('GET list matches the contract and document numbers are unique', { tag: '@smoke' }, async ({ estudiantesApi }) => {
    const { status, body } = await estudiantesApi.list();

    expect(status).toBe(200);
    expect(new Set(body.map((e) => e.numero_documento)).size).toBe(body.length);
  });

  test('full lifecycle: register → edit → delete', { tag: '@write' }, async ({ estudiantesApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    const input = anEstudiante(carrera.id).build();

    const created = await estudiantesApi.create(input);
    data.track('estudiantes', created.body.id);
    expect(created.status).toBe(201);

    const stored = await estudiantesApi.findById(created.body.id);
    expect(stored).toMatchObject({ ...input, fecha_nacimiento: expect.stringContaining('2000-01-1'), carrera_nombre: carrera.nombre });

    const changes = { ...input, correo: `edited.${input.correo}`, telefono: '3109998877' };
    expect((await estudiantesApi.update(created.body.id, changes)).status).toBe(200);
    expect(await estudiantesApi.findById(created.body.id)).toMatchObject({ correo: changes.correo, telefono: changes.telefono });

    const deleted = await estudiantesApi.delete(created.body.id);
    expect(deleted.body.message).toBe('Estudiante eliminado');
    expect(await estudiantesApi.findById(created.body.id)).toBeUndefined();
  });

  test('a program with enrolled students cannot be deleted (referential integrity)', { tag: '@write' }, async ({ carrerasApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    await data.createEstudiante(anEstudiante(carrera.id).build());

    const { status } = await carrerasApi.raw('DELETE', `${carrerasApi.path}/${carrera.id}`);

    // The FK prevents it; the correct contract would be 409, but today it responds 500 with the MySQL error.
    knownBug('UWP-005', status === 500);
    expect(status).toBe(409);
    expect(await carrerasApi.findById(carrera.id)).toBeDefined();
  });

  test.describe('validations', { tag: ['@write', '@negative'] }, () => {
    test('duplicate document responds 409', async ({ estudiantesApi, data }) => {
      knownBug('UWP-005');
      const carrera = await data.createCarrera(aCarrera().build());
      const existing = await data.createEstudiante(anEstudiante(carrera.id).build());
      const { status } = await estudiantesApi.raw('POST', estudiantesApi.path, anEstudiante(carrera.id).with({ numero_documento: existing.numero_documento }).build());
      expect(status).toBe(409);
    });

    for (const [label, payload] of [
      ['an invalid email format', { correo: 'not-an-email' }],
      ['a future birth date', { fecha_nacimiento: '2099-01-01' }],
      ['an unknown document type', { tipo_documento: 'XYZ' }],
      ['a status outside the enum', { estado: 'graduated' }],
    ] as const) {
      test(`rejects ${label}`, async ({ estudiantesApi, data }) => {
        knownBug('UWP-003');
        const carrera = await data.createCarrera(aCarrera().build());
        const { status, body } = await estudiantesApi.raw<{ id?: number }>('POST', estudiantesApi.path, anEstudiante(carrera.id).withRaw(payload));
        data.track('estudiantes', body?.id);
        expect(status).toBe(400);
      });
    }

    test('missing required fields responds 400', async ({ estudiantesApi }) => {
      knownBug('UWP-002');
      expect((await estudiantesApi.raw('POST', estudiantesApi.path, {})).status).toBe(400);
    });
  });
});
