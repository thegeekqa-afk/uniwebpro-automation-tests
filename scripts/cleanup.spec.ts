import { test, expect } from '@fixtures';
import { APP } from '@config/env';

/**
 * Manual cleanup of orphan data created by the suite (QA-AUTO prefix), for example
 * after an aborted run. Usage: `npm run cleanup`. Never touches data without the prefix.
 */
test('delete orphan test data', async ({ carrerasApi, materiasApi, estudiantesApi }) => {
  test.skip(process.env.QA_CLEANUP !== 'true', 'Only with npm run cleanup (QA_CLEANUP=true)');

  const isQa = (s: string | null | undefined) => (s ?? '').includes(APP.qaPrefix);
  const estudiantes = (await estudiantesApi.all()).filter((e) => isQa(e.nombres) || isQa(e.apellidos));
  const materias = (await materiasApi.all()).filter((m) => isQa(m.nombre));
  const carreras = (await carrerasApi.all()).filter((c) => isQa(c.nombre) || c.nombre.includes('QA-XSS'));

  for (const e of estudiantes) await estudiantesApi.delete(e.id);
  for (const m of materias) await materiasApi.delete(m.id);
  for (const c of carreras) await carrerasApi.delete(c.id);

  test.info().annotations.push({ type: 'cleanup', description: `estudiantes=${estudiantes.length} materias=${materias.length} carreras=${carreras.length}` });
  expect((await carrerasApi.all()).filter((c) => isQa(c.nombre))).toHaveLength(0);
});
