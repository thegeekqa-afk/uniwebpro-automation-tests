# Test plan and findings: UniwebPro

**Environment:** https://uniwebpro.geekqa.net · **Analysis date:** 2026-12-10

## 1. System under test

React 19 SPA (Vite, react-router, framer-motion, Tailwind), served by Express on top of MySQL (Hostinger). The UI is in Spanish.

| View | Route | API consumed |
|---|---|---|
| Dashboard (Tablero) | `/` | `GET /api/stats`, `/api/trends`, `/api/activities` |
| Programs (Carreras) | `/carreras` | `GET/POST /api/carreras`, `PUT/DELETE /api/carreras/:id` |
| Courses (Materias) | `/materias` | `GET/POST /api/materias`, `DELETE /api/materias/:id` (no PUT), `GET /api/carreras` |
| Students (Estudiantes) | `/estudiantes` | `GET/POST /api/estudiantes`, `PUT/DELETE /api/estudiantes/:id`, `GET /api/carreras` |
| Settings (Configuración) | `/config` | Linked in the menu, but has no view |

**Data rules (`database.sql`):** `carreras.codigo`, `materias.codigo` and `estudiantes.numero_documento` are UNIQUE. Courses have an FK to programs with `ON DELETE CASCADE`; students have an FK to programs without cascade, which blocks deletion. The status enums are `activa/inactiva` and `activo/inactivo`. There is no authentication.

## 2. Strategy

| Level | Approach | Data |
|---|---|---|
| API | Zod contract, CRUD, negatives, referential integrity, dashboard invariants (sum of trends = total students) | Own data, created and cleaned up per test |
| Functional UI | End-to-end flows against the real backend + forced states with `page.route` | Oracle: the response the page receives |
| Accessibility | axe-core WCAG 2.2 AA with baseline + keyboard and semantics checks | Read-only |
| Cross-browser | Read-only smoke on 3 engines and 2 mobile devices | Read-only |
| Performance | p50/p95 per endpoint (8 samples), 10 concurrent requests, LCP/CLS/TTFB, JS budget | Read-only, no stress |
| Security | Headers, HTTPS, CORS, auth, error leakage, stored XSS, SQL injection | Own data (`@write`) |

**Exit criterion:** 0 unexpected results. Known defects run as expected failures and do not block.

## 3. First run results

156 tests: 0 unexpected, 0 flaky, 1 skipped (manual cleanup). No test data left in the DB.

| Project | Tests | Passed | Known bug |
|---|---|---|---|
| api | 36 | 13 | 23 |
| functional | 42 | 35 | 7 |
| a11y | 15 | 11 | 4 |
| cross-browser (×5) | 40 | 38 | 2 (mobile) |
| performance | 15 | 14 | 1 |
| security | 8 | 4 | 4 |

**Measured metrics:** LCP 1.0–1.4 s · CLS < 0.01 · TTFB ≈ 420 ms · JS bundle 416 KB (a single chunk) · API p95 < 1.5 s.

## 4. Findings

### Critical and high

| ID | Severity | Finding |
|---|---|---|
| — | **Critical** | `server.ts` in the `uniwebpro1` repo contains the MySQL user and password in plain text (commit `62960a5`). The repo is private, but the credential remains in the history: **rotate the password** and read it from environment variables. |
| UWP-022 | High | The API does not require authentication: anyone can create, edit and delete data. |
| UWP-021 | High | CORS `*` on write endpoints too: any site can trigger a `DELETE` from a visitor's browser. |
| UWP-003 | High | The backend does not validate business rules: it accepts credits or semesters ≤ 0, invalid emails, future dates and statuses outside the enum (MySQL stores them empty). |
| UWP-009 | High | On mobile (< 768 px) the sidebar is hidden and the menu button toggles a state that is never rendered: **there is no navigation on mobile**. |
| UWP-011 | High | The DB already contains 60 records that break the rules (negative credits, birth dates in 0101 or 2028, etc.). |

### Medium

| ID | Finding |
|---|---|
| UWP-001 | Non-existent `/api` routes respond **200 with HTML** instead of 404 (the SPA fallback catches `/api/*`). |
| UWP-002 | Incomplete payload responds 500 instead of 400. |
| UWP-004 | PUT/DELETE on a non-existent id respond 200 instead of 404. |
| UWP-005 | Duplicates and FK violations respond 500 instead of 409. |
| UWP-013 | Errors expose the raw MySQL message (columns, indexes). |
| UWP-006 | The Programs search box does not filter (input without `onChange`). |
| UWP-007 | The Courses Edit button does nothing and `PUT /api/materias/:id` does not exist. |
| UWP-008 | "Configuración" leads to an empty view. |
| UWP-010 | "Carreras Activas" (active programs) also counts inactive ones. |
| UWP-012 | When editing a student, the birth date is not prefilled (ISO value in an `input type=date`). |
| UWP-016 | The form accepts future birth dates (no `max`). |
| UWP-014 | HSTS, `X-Content-Type-Options`, anti-clickjacking and `Referrer-Policy` are missing; `X-Powered-By: Express` is exposed. |

### Low (UX, accessibility and performance)

| ID | Finding |
|---|---|
| UWP-015 | Programs and Courses show errors with a native `alert()` (Students uses notifications). |
| UWP-017 | The active menu link does not expose `aria-current="page"`. |
| UWP-018 | 23 icon-only buttons without an accessible name (edit, delete, close, menu, notifications). |
| UWP-019 | `<label>` elements are not associated with their fields. |
| UWP-020 | `<html lang="en">` with Spanish content. |
| UWP-023 | Hashed assets are served with `max-age=0`: every visit revalidates JS and CSS. |

## 5. Risks and out of scope

- **Load or stress testing:** out of scope because the environment is shared; concurrency is limited to 10 requests.
- **Visual regression:** not included because the dashboard shows live data (activities, relative times). It can be added using `mock` to pin the data.
- **Unpaginated lists:** `/api/estudiantes` returns every record. The response-size test raises an alert before it affects the UI.
