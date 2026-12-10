import { test, expect } from '@fixtures';
import { knownBug } from '@utils/knownBug';

test.describe('API: enrutamiento y calidad de datos', { tag: ['@api'] }, () => {
  test('todas las rutas de listado responden JSON', { tag: '@smoke' }, async ({ http }) => {
    for (const path of ['/api/carreras', '/api/materias', '/api/estudiantes', '/api/stats', '/api/trends', '/api/activities']) {
      const { status, contentType } = await http.raw('GET', path);
      expect.soft(status, path).toBe(200);
      expect.soft(contentType, path).toContain('application/json');
    }
  });

  for (const path of ['/api/no-existe', '/api/carreras/1', '/api/estudiantes/1']) {
    test(`GET ${path} (no implementado) responde 404 JSON`, { tag: '@negative' }, async ({ http }) => {
      knownBug('UWP-001');
      const { status, contentType } = await http.raw('GET', path);
      expect(status).toBe(404);
      expect(contentType).toContain('application/json');
    });
  }

  test('los datos almacenados respetan las reglas de negocio', async ({ carrerasApi, materiasApi, estudiantesApi }, testInfo) => {
    knownBug('UWP-011');
    const [carreras, materias, estudiantes] = await Promise.all([carrerasApi.all(), materiasApi.all(), estudiantesApi.all()]);
    const today = Date.now();

    const issues = [
      ...carreras.filter((c) => !['activa', 'inactiva'].includes(c.estado) || c.duracion_semestres < 1).map((c) => `carrera ${c.codigo}`),
      ...materias.filter((m) => m.creditos < 1 || m.semestre < 1).map((m) => `materia ${m.codigo} (créditos ${m.creditos}, semestre ${m.semestre})`),
      ...estudiantes
        .filter((e) => e.fecha_nacimiento && (Date.parse(e.fecha_nacimiento) > today || Date.parse(e.fecha_nacimiento) < Date.parse('1900-01-01')))
        .map((e) => `estudiante ${e.numero_documento} (nacimiento ${e.fecha_nacimiento?.slice(0, 10)})`),
    ];
    await testInfo.attach('registros-invalidos.json', { body: JSON.stringify(issues, null, 2), contentType: 'application/json' });
    expect(issues, `${issues.length} registros fuera de regla`).toEqual([]);
  });
});
