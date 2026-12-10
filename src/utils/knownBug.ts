import { test } from '@playwright/test';

/**
 * Catálogo de defectos detectados en el análisis (id → descripción).
 * Los tests que los cubren afirman el comportamiento CORRECTO y se marcan con
 * `knownBug(id)`: la suite queda en verde mientras el bug exista, y Playwright
 * reporta "passed unexpectedly" cuando se corrige, para retirar la marca.
 */
export const BUGS = {
  'UWP-001': 'Rutas /api inexistentes (y GET por id) responden 200 con el HTML de la SPA en lugar de 404',
  'UWP-002': 'POST sin campos obligatorios responde 500 con el error crudo de MySQL en lugar de 400',
  'UWP-003': 'El backend no valida reglas de negocio: acepta semestres/créditos negativos y estados fuera del enum',
  'UWP-004': 'PUT/DELETE sobre un id inexistente responden 200 en lugar de 404',
  'UWP-005': 'Código o documento duplicado responde 500 con el mensaje de MySQL en lugar de 409',
  'UWP-006': 'El buscador de Carreras no filtra (input sin onChange)',
  'UWP-007': 'El botón Editar de Materias no hace nada (sin onClick) y el backend no expone PUT /api/materias/:id',
  'UWP-008': 'El enlace "Configuración" lleva a /config, ruta sin vista: el contenido principal queda vacío',
  'UWP-009': 'En móvil (<768px) la barra lateral se oculta y el botón de menú no abre nada: no hay navegación',
  'UWP-010': 'La tarjeta "Carreras Activas" muestra el total de carreras, sin filtrar por estado',
  'UWP-011': 'Datos existentes fuera de regla de negocio (créditos <= 0, fechas de nacimiento futuras, estados vacíos)',
  'UWP-012': 'Al editar un estudiante, la fecha de nacimiento ISO no se muestra en el input type=date',
  'UWP-013': 'Errores de validación/BD exponen detalles internos (nombres de columnas, índices)',
  'UWP-014': 'Faltan cabeceras de seguridad (HSTS, X-Content-Type-Options, X-Frame-Options/CSP frame-ancestors) y se expone X-Powered-By',
  'UWP-015': 'Carreras y Materias muestran errores con alert() nativo en lugar de mensajes en la UI',
  'UWP-016': 'El formulario de Estudiante acepta fechas de nacimiento futuras',
  'UWP-017': 'El enlace activo del menú solo se distingue por color: no expone aria-current="page"',
  'UWP-018': 'Botones de solo ícono (editar, eliminar, cerrar, menú, notificaciones) sin nombre accesible',
  'UWP-019': 'Los <label> no están asociados a sus campos (sin for/id): no se pueden ubicar por etiqueta',
  'UWP-020': 'El documento declara lang="en" con contenido en español',
  'UWP-021': 'CORS abierto (Access-Control-Allow-Origin: *) también en endpoints de escritura',
  'UWP-022': 'La API no exige autenticación: cualquiera puede crear, editar y borrar datos',
  'UWP-023': 'Los assets con hash se sirven con Cache-Control: max-age=0 (sin caché a largo plazo)',
} as const;

export type BugId = keyof typeof BUGS;

export function knownBug(id: BugId, condition = true): void {
  test.info().annotations.push({ type: 'issue', description: `${id}: ${BUGS[id]}` });
  test.fail(condition, `${id}: ${BUGS[id]}`);
}
