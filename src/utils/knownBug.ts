import { test } from '@playwright/test';

/**
 * Catalog of defects found during the analysis (id → description).
 * Tests covering them assert the CORRECT behavior and are marked with
 * `knownBug(id)`: the suite stays green while the bug exists, and Playwright
 * reports "passed unexpectedly" once it is fixed, so the mark can be removed.
 */
export const BUGS = {
  'UWP-001': 'Non-existent /api routes (and GET by id) respond 200 with the SPA HTML instead of 404',
  'UWP-002': 'POST without required fields responds 500 with the raw MySQL error instead of 400',
  'UWP-003': 'The backend does not validate business rules: it accepts negative semesters/credits and statuses outside the enum',
  'UWP-004': 'PUT/DELETE on a non-existent id respond 200 instead of 404',
  'UWP-005': 'Duplicate code or document responds 500 with the MySQL message instead of 409',
  'UWP-006': 'The Programs (Carreras) search box does not filter (input without onChange)',
  'UWP-007': 'The Courses (Materias) Edit button does nothing (no onClick) and the backend does not expose PUT /api/materias/:id',
  'UWP-008': 'The "Configuración" link goes to /config, a route with no view: the main content stays empty',
  'UWP-009': 'On mobile (<768px) the sidebar is hidden and the menu button opens nothing: there is no navigation',
  'UWP-010': 'The "Carreras Activas" card shows the total number of programs, without filtering by status',
  'UWP-011': 'Existing data breaks business rules (credits <= 0, future birth dates, empty statuses)',
  'UWP-012': 'When editing a student, the ISO birth date is not shown in the input type=date',
  'UWP-013': 'Validation/DB errors expose internal details (column names, indexes)',
  'UWP-014': 'Security headers are missing (HSTS, X-Content-Type-Options, X-Frame-Options/CSP frame-ancestors) and X-Powered-By is exposed',
  'UWP-015': 'Programs and Courses show errors with a native alert() instead of in-UI messages',
  'UWP-016': 'The Student form accepts future birth dates',
  'UWP-017': 'The active menu link is only distinguished by color: it does not expose aria-current="page"',
  'UWP-018': 'Icon-only buttons (edit, delete, close, menu, notifications) without an accessible name',
  'UWP-019': '<label> elements are not associated with their fields (no for/id): fields cannot be located by label',
  'UWP-020': 'The document declares lang="en" with Spanish content',
  'UWP-021': 'Open CORS (Access-Control-Allow-Origin: *) on write endpoints too',
  'UWP-022': 'The API does not require authentication: anyone can create, edit and delete data',
  'UWP-023': 'Hashed assets are served with Cache-Control: max-age=0 (no long-term caching)',
} as const;

export type BugId = keyof typeof BUGS;

export function knownBug(id: BugId, condition = true): void {
  test.info().annotations.push({ type: 'issue', description: `${id}: ${BUGS[id]}` });
  test.fail(condition, `${id}: ${BUGS[id]}`);
}
