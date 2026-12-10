import { test, expect } from '@fixtures';
import { aCarrera, aMateria } from '@builders/index';
import { knownBug } from '@utils/knownBug';

test.describe('API Materias /api/materias', { tag: ['@api'] }, () => {
  test('GET lista cumple el contrato y cada materia referencia una carrera existente', { tag: '@smoke' }, async ({ materiasApi, carrerasApi }) => {
    const [{ status, body }, carreras] = await Promise.all([materiasApi.list(), carrerasApi.all()]);
    const nombrePorId = new Map(carreras.map((c) => [c.id, c.nombre]));

    expect(status).toBe(200);
    for (const m of body) {
      expect.soft(nombrePorId.get(m.carrera_id), `carrera_nombre de ${m.codigo}`).toBe(m.carrera_nombre);
    }
  });

  test('crear y eliminar una materia asociada a una carrera', { tag: '@write' }, async ({ materiasApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    const input = aMateria(carrera.id).build();

    const created = await materiasApi.create(input);
    data.track('materias', created.body.id);
    expect(created.status).toBe(201);

    const stored = await materiasApi.findById(created.body.id);
    expect(stored).toMatchObject({ ...input, carrera_nombre: carrera.nombre });

    const deleted = await materiasApi.delete(created.body.id);
    expect(deleted.body.message).toBe('Materia eliminada');
    expect(await materiasApi.findById(created.body.id)).toBeUndefined();
  });

  test('eliminar una carrera elimina en cascada sus materias (ON DELETE CASCADE)', { tag: '@write' }, async ({ materiasApi, carrerasApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    const materia = await data.createMateria(aMateria(carrera.id).build());

    await carrerasApi.delete(carrera.id);

    expect(await materiasApi.findById(materia.id)).toBeUndefined();
  });

  test('no existe endpoint de edición (PUT /api/materias/:id)', { tag: '@negative' }, async ({ materiasApi }) => {
    knownBug('UWP-007');
    // Id inexistente: nunca modifica datos reales. Express responde "Cannot PUT" si la ruta no existe.
    const { body } = await materiasApi.raw<string>('PUT', `${materiasApi.path}/999999999`, {});
    expect(String(body)).not.toContain('Cannot PUT');
  });

  test.describe('validaciones', { tag: ['@write', '@negative'] }, () => {
    test('carrera inexistente responde 400/422, no 500', async ({ materiasApi, data }) => {
      const { status, body } = await materiasApi.raw<{ id?: number }>('POST', materiasApi.path, aMateria(999_999_999).build());
      data.track('materias', body?.id);
      knownBug('UWP-002', status === 500);
      expect([400, 422]).toContain(status);
    });

    for (const [caso, payload] of [
      ['créditos negativos', { creditos: -3 }],
      ['créditos cero', { creditos: 0 }],
      ['semestre cero', { semestre: 0 }],
    ] as const) {
      test(`rechaza ${caso}`, async ({ materiasApi, data }) => {
        knownBug('UWP-003');
        const carrera = await data.createCarrera(aCarrera().build());
        const { status, body } = await materiasApi.raw<{ id?: number }>('POST', materiasApi.path, aMateria(carrera.id).withRaw(payload));
        data.track('materias', body?.id);
        expect(status).toBe(400);
      });
    }
  });
});
