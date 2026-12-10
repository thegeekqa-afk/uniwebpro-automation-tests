import AxeBuilder from '@axe-core/playwright';
import { Page, TestInfo } from '@playwright/test';

type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;
export type AxeViolation = AxeResults['violations'][number];

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Baseline de violaciones ya reportadas (regla axe → hallazgo).
 * Las pruebas fallan solo ante violaciones NUEVAS; al corregir una, quítala de aquí.
 */
export const KNOWN_A11Y_ISSUES: Record<string, string> = {
  'button-name': 'Botones de solo ícono (editar, eliminar, cerrar modal, notificaciones, ajustes, menú) sin nombre accesible',
  label: 'Inputs de formularios y buscadores sin <label for> asociado (solo placeholder)',
  'select-name': 'Selects de Carrera / Tipo de documento / Estado sin label asociado',
  'color-contrast': 'Textos slate-400/500 y badges con contraste inferior a 4.5:1',
};

export interface A11yReport {
  all: AxeViolation[];
  blocking: AxeViolation[];
  known: AxeViolation[];
}

/** Ejecuta axe, adjunta el reporte al test y separa violaciones conocidas de nuevas. */
export async function scanA11y(
  page: Page,
  testInfo: TestInfo,
  options: { include?: string; exclude?: string[]; impacts?: string[] } = {},
): Promise<A11yReport> {
  const impacts = options.impacts ?? ['critical', 'serious'];
  let builder = new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page'] }).withTags(WCAG_TAGS);
  if (options.include) builder = builder.include(options.include);
  for (const sel of options.exclude ?? []) builder = builder.exclude(sel);

  const results = await builder.analyze();
  await testInfo.attach('axe-violations.json', { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' });

  const relevant = results.violations.filter((v) => impacts.includes(v.impact ?? ''));
  const known = relevant.filter((v) => v.id in KNOWN_A11Y_ISSUES);
  for (const v of known) {
    testInfo.annotations.push({ type: 'known-a11y', description: `${v.id} (${v.nodes.length} nodos): ${KNOWN_A11Y_ISSUES[v.id]}` });
  }
  return { all: results.violations, blocking: relevant.filter((v) => !(v.id in KNOWN_A11Y_ISSUES)), known };
}

export const summarize = (violations: AxeViolation[]): string[] =>
  violations.map((v) => `[${v.impact}] ${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
