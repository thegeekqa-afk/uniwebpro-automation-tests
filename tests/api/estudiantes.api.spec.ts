import { test, expect } from '@fixtures';
import { aCarrera, anEstudiante } from '@builders/index';
import { knownBug } from '@utils/knownBug';

test.describe('API Estudiantes /api/estudiantes', { tag: ['@api'] }, () => {
  test('GET lista cumple el contrato y los documentos son únicos', { tag: '@smoke' }, async ({ estudiantesApi }) => {
    const { status, body } = await estudiantesApi.list();

    expect(status).toBe(200);
    expect(new Set(body.map((e) => e.numero_documento)).size).toBe(body.length);
  });

  test('ciclo de vida completo: registrar → editar → eliminar', { tag: '@write' }, async ({ estudiantesApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    const input = anEstudiante(carrera.id).build();

    const created = await estudiantesApi.create(input);
    data.track('estudiantes', created.body.id);
    expect(created.status).toBe(201);

    const stored = await estudiantesApi.findById(created.body.id);
    expect(stored).toMatchObject({ ...input, fecha_nacimiento: expect.stringContaining('2000-01-1'), carrera_nombre: carrera.nombre });

    const changes = { ...input, correo: `editado.${input.correo}`, telefono: '3109998877' };
    expect((await estudiantesApi.update(created.body.id, changes)).status).toBe(200);
    expect(await estudiantesApi.findById(created.body.id)).toMatchObject({ correo: changes.correo, telefono: changes.telefono });

    const deleted = await estudiantesApi.delete(created.body.id);
    expect(deleted.body.message).toBe('Estudiante eliminado');
    expect(await estudiantesApi.findById(created.body.id)).toBeUndefined();
  });

  test('no se puede eliminar una carrera con estudiantes matriculados (integridad referencial)', { tag: '@write' }, async ({ carrerasApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    await data.createEstudiante(anEstudiante(carrera.id).build());

    const { status } = await carrerasApi.raw('DELETE', `${carrerasApi.path}/${carrera.id}`);

    // La FK lo impide; el contrato correcto sería 409 y hoy responde 500 con el error de MySQL.
    knownBug('UWP-005', status === 500);
    expect(status).toBe(409);
    expect(await carrerasApi.findById(carrera.id)).toBeDefined();
  });

  test.describe('validaciones', { tag: ['@write', '@negative'] }, () => {
    test('documento duplicado responde 409', async ({ estudiantesApi, data }) => {
      knownBug('UWP-005');
      const carrera = await data.createCarrera(aCarrera().build());
      const existing = await data.createEstudiante(anEstudiante(carrera.id).build());
      const { status } = await estudiantesApi.raw('POST', estudiantesApi.path, anEstudiante(carrera.id).with({ numero_documento: existing.numero_documento }).build());
      expect(status).toBe(409);
    });

    for (const [caso, payload] of [
      ['correo con formato inválido', { correo: 'no-es-un-correo' }],
      ['fecha de nacimiento futura', { fecha_nacimiento: '2099-01-01' }],
      ['tipo de documento desconocido', { tipo_documento: 'XYZ' }],
      ['estado fuera del enum', { estado: 'graduado' }],
    ] as const) {
      test(`rechaza ${caso}`, async ({ estudiantesApi, data }) => {
        knownBug('UWP-003');
        const carrera = await data.createCarrera(aCarrera().build());
        const { status, body } = await estudiantesApi.raw<{ id?: number }>('POST', estudiantesApi.path, anEstudiante(carrera.id).withRaw(payload));
        data.track('estudiantes', body?.id);
        expect(status).toBe(400);
      });
    }

    test('sin campos obligatorios responde 400', async ({ estudiantesApi }) => {
      knownBug('UWP-002');
      expect((await estudiantesApi.raw('POST', estudiantesApi.path, {})).status).toBe(400);
    });
  });
});
