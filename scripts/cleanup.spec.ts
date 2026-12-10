import { test, expect } from '@fixtures';
import { APP } from '@config/env';

/**
 * Limpieza manual de datos huérfanos creados por la suite (prefijo QA-AUTO), por ejemplo
 * tras abortar una ejecución. Uso: `npm run cleanup`. Nunca toca datos sin el prefijo.
 */
test('eliminar datos de prueba huérfanos', async ({ carrerasApi, materiasApi, estudiantesApi }) => {
  test.skip(process.env.QA_CLEANUP !== 'true', 'Solo con npm run cleanup (QA_CLEANUP=true)');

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
