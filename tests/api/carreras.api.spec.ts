import { test, expect } from '@fixtures';
import { aCarrera } from '@builders/index';
import { ApiErrorSchema } from '@schemas/dashboard.schema';
import { knownBug } from '@utils/knownBug';

test.describe('API Carreras /api/carreras', { tag: ['@api'] }, () => {
  test('GET lista cumple el contrato', { tag: '@smoke' }, async ({ carrerasApi }) => {
    const { status, body } = await carrerasApi.list();

    expect(status).toBe(200);
    expect(body.length).toBeGreaterThan(0);
    expect(new Set(body.map((c) => c.codigo)).size, 'códigos únicos').toBe(body.length);
  });

  test('ciclo de vida completo: crear → leer → actualizar → eliminar', { tag: '@write' }, async ({ carrerasApi, data }) => {
    const input = aCarrera().build();

    const created = await carrerasApi.create(input);
    data.track('carreras', created.body.id);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject(input);

    await test.step('el registro aparece en el listado con timestamps', async () => {
      const stored = await carrerasApi.findById(created.body.id);
      expect(stored).toMatchObject(input);
      expect(Date.parse(stored!.created_at)).not.toBeNaN();
    });

    const changes = { ...input, nombre: `${input.nombre} (editada)`, duracion_semestres: 8, estado: 'inactiva' as const };
    const updated = await carrerasApi.update(created.body.id, changes);
    expect(updated.status).toBe(200);
    expect(await carrerasApi.findById(created.body.id)).toMatchObject(changes);

    const deleted = await carrerasApi.delete(created.body.id);
    expect(deleted.status).toBe(200);
    expect(deleted.body.message).toBe('Carrera eliminada');
    expect(await carrerasApi.findById(created.body.id)).toBeUndefined();
  });

  test.describe('validaciones', { tag: ['@write', '@negative'] }, () => {
    test('sin campos obligatorios responde 400', async ({ carrerasApi }) => {
      knownBug('UWP-002');
      const { status, body } = await carrerasApi.raw('POST', carrerasApi.path, {});
      expect(ApiErrorSchema.safeParse(body).success).toBe(true);
      expect(status).toBe(400);
    });

    test('código duplicado responde 409', async ({ carrerasApi, data }) => {
      knownBug('UWP-005');
      const existing = await data.createCarrera(aCarrera().build());
      const { status } = await carrerasApi.raw('POST', carrerasApi.path, aCarrera().with({ codigo: existing.codigo }).build());
      expect(status).toBe(409);
    });

    for (const [caso, payload] of [
      ['duración negativa', { duracion_semestres: -5 }],
      ['duración cero', { duracion_semestres: 0 }],
      ['estado fuera del enum', { estado: 'cerrada' }],
      ['nombre vacío', { nombre: '' }],
    ] as const) {
      test(`rechaza ${caso}`, async ({ carrerasApi, data }) => {
        knownBug('UWP-003');
        const { status, body } = await carrerasApi.raw<{ id?: number }>('POST', carrerasApi.path, aCarrera().withRaw(payload));
        data.track('carreras', body?.id); // si el backend lo acepta, se limpia igual
        expect(status).toBe(400);
      });
    }

    test('PUT y DELETE sobre un id inexistente responden 404', async ({ carrerasApi }) => {
      knownBug('UWP-004');
      const missingId = 999_999_999;
      expect.soft((await carrerasApi.raw('PUT', `${carrerasApi.path}/${missingId}`, aCarrera().build())).status).toBe(404);
      expect((await carrerasApi.raw('DELETE', `${carrerasApi.path}/${missingId}`)).status).toBe(404);
    });
  });

  test('JSON malformado responde 400', { tag: '@negative' }, async ({ carrerasApi }) => {
    const { status } = await carrerasApi.raw('POST', carrerasApi.path, '{"nombre": ');
    expect(status).toBe(400);
  });
});
