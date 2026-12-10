import { test, expect } from '@fixtures';
import { aCarrera } from '@builders/index';
import { ApiErrorSchema } from '@schemas/dashboard.schema';
import { knownBug } from '@utils/knownBug';

test.describe('Programs API /api/carreras', { tag: ['@api'] }, () => {
  test('GET list matches the contract', { tag: '@smoke' }, async ({ carrerasApi }) => {
    const { status, body } = await carrerasApi.list();

    expect(status).toBe(200);
    expect(body.length).toBeGreaterThan(0);
    expect(new Set(body.map((c) => c.codigo)).size, 'unique codes').toBe(body.length);
  });

  test('full lifecycle: create → read → update → delete', { tag: '@write' }, async ({ carrerasApi, data }) => {
    const input = aCarrera().build();

    const created = await carrerasApi.create(input);
    data.track('carreras', created.body.id);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject(input);

    await test.step('the record appears in the list with timestamps', async () => {
      const stored = await carrerasApi.findById(created.body.id);
      expect(stored).toMatchObject(input);
      expect(Date.parse(stored!.created_at)).not.toBeNaN();
    });

    const changes = { ...input, nombre: `${input.nombre} (edited)`, duracion_semestres: 8, estado: 'inactiva' as const };
    const updated = await carrerasApi.update(created.body.id, changes);
    expect(updated.status).toBe(200);
    expect(await carrerasApi.findById(created.body.id)).toMatchObject(changes);

    const deleted = await carrerasApi.delete(created.body.id);
    expect(deleted.status).toBe(200);
    expect(deleted.body.message).toBe('Carrera eliminada');
    expect(await carrerasApi.findById(created.body.id)).toBeUndefined();
  });

  test.describe('validations', { tag: ['@write', '@negative'] }, () => {
    test('missing required fields responds 400', async ({ carrerasApi }) => {
      knownBug('UWP-002');
      const { status, body } = await carrerasApi.raw('POST', carrerasApi.path, {});
      expect(ApiErrorSchema.safeParse(body).success).toBe(true);
      expect(status).toBe(400);
    });

    test('duplicate code responds 409', async ({ carrerasApi, data }) => {
      knownBug('UWP-005');
      const existing = await data.createCarrera(aCarrera().build());
      const { status } = await carrerasApi.raw('POST', carrerasApi.path, aCarrera().with({ codigo: existing.codigo }).build());
      expect(status).toBe(409);
    });

    for (const [label, payload] of [
      ['negative duration', { duracion_semestres: -5 }],
      ['zero duration', { duracion_semestres: 0 }],
      ['status outside the enum', { estado: 'closed' }],
      ['empty name', { nombre: '' }],
    ] as const) {
      test(`rejects ${label}`, async ({ carrerasApi, data }) => {
        knownBug('UWP-003');
        const { status, body } = await carrerasApi.raw<{ id?: number }>('POST', carrerasApi.path, aCarrera().withRaw(payload));
        data.track('carreras', body?.id); // if the backend accepts it, it still gets cleaned up
        expect(status).toBe(400);
      });
    }

    test('PUT and DELETE on a non-existent id respond 404', async ({ carrerasApi }) => {
      knownBug('UWP-004');
      const missingId = 999_999_999;
      expect.soft((await carrerasApi.raw('PUT', `${carrerasApi.path}/${missingId}`, aCarrera().build())).status).toBe(404);
      expect((await carrerasApi.raw('DELETE', `${carrerasApi.path}/${missingId}`)).status).toBe(404);
    });
  });

  test('malformed JSON responds 400', { tag: '@negative' }, async ({ carrerasApi }) => {
    const { status } = await carrerasApi.raw('POST', carrerasApi.path, '{"nombre": ');
    expect(status).toBe(400);
  });
});
