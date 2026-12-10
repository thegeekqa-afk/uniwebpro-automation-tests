# UniwebPro Automation Tests

Automation suite built with **Playwright + TypeScript** for [UniwebPro](https://uniwebpro.geekqa.net), a university management application (React + Express + MySQL) with Programs (Carreras), Courses (Materias) and Students (Estudiantes) modules.

It covers six test types, each in its own Playwright project:

| Project | Folder | What it validates |
|---|---|---|
| `api` | `tests/api` | Contract (Zod), full CRUD, negative validations, referential integrity and data quality |
| `functional` | `tests/functional` | UI flows: navigation, dashboard (with API oracle), CRUD through forms, search, empty and error states (mocked API) |
| `a11y` | `tests/a11y` | WCAG 2.2 AA with axe-core (with baseline) + keyboard, focus, headings, `lang`, `aria-current` |
| `cross-*` | `tests/cross-browser` | Smoke on Chromium, Firefox, WebKit, Pixel 7 and iPhone 15: rendering, native form controls, responsive layout, mobile navigation |
| `performance` | `tests/performance` | API p50/p95 latency, light concurrency, compression, Core Web Vitals (LCP, CLS, TTFB), JS budget and caching |
| `security` | `tests/security` | HTTPS, headers, CORS, authentication, DB error leakage, stored XSS, SQL injection |

> The application under test is in Spanish. UI labels, headings, dialog texts, API messages and domain names (`carreras`, `materias`, `estudiantes`) are kept as the app exposes them; everything else in this repo is in English.

## Quick start

```bash
npm ci
npx playwright install chromium firefox webkit
cp .env.example .env          # optional: BASE_URL, performance budgets

npm run test:smoke            # ~1 min, read-only
npm test                      # everything except @write (read-only)
npm run test:all              # everything, including tests that write data
npm run report                # opens the HTML report
```

| Script | Use |
|---|---|
| `test:api` · `test:functional` · `test:a11y` · `test:security` | A single test type |
| `test:cross` | 5-browser/device matrix |
| `test:perf` | Performance, serial (1 worker) |
| `test:write` | Only the `@write` tests |
| `cleanup` | Deletes orphan `QA-AUTO` data (e.g. after an aborted run) |
| `typecheck` | `tsc --noEmit` |

### Writing data

Tests that create, edit or delete data are tagged `@write` and **are skipped unless `ALLOW_WRITE=true`**. All created data carries the `QA-AUTO` prefix and a unique per-run suffix, and the `data` fixture deletes it when each test ends (even on failure), in dependency order: students → courses → programs.

### Tags

`@smoke` `@api` `@functional` `@a11y` `@cross-browser` `@performance` `@security` `@write` `@negative` `@mock`. Example: `npx playwright test --grep "@api" --grep-invert "@write"`.

## CI (GitHub Actions)

The [`ci.yml`](.github/workflows/ci.yml) workflow typechecks, runs the selected suites in parallel jobs and publishes a single merged report.

| Trigger | Suites | Writes data |
|---|---|---|
| Push / pull request to `main` | API, functional, a11y, security and cross-browser (5 browsers/devices) | No (`@write` tests skipped) |
| Schedule (Mon–Fri 06:00 Bogotá) | Full: API, functional, a11y, security, cross-browser, performance | Yes |
| Manual (*Run workflow*) | `smoke`, `regression`, `cross-browser`, `performance` or `full` | Optional (`allow_write`) |

**Where to see the results**

- **Run summary:** each run's page in the *Actions* tab shows totals, results per project, failures with their error, known bugs reproduced, bugs that no longer reproduce and performance metrics (built by [`scripts/ci/summary.mjs`](scripts/ci/summary.mjs)).
- **HTML report:** for runs on `main` it is published to GitHub Pages at <https://thegeekqa-afk.github.io/uniwebpro-automation-tests/> (latest run; also linked from the summary and from the `github-pages` environment), with traces, screenshots and videos of failures. It is also attached to every run as the `playwright-report` artifact, together with `results.json` and `junit.xml`.

Each test job writes a Playwright *blob* report; the `report` job merges them with `playwright merge-reports`. To point the pipeline at another environment, set the `BASE_URL` repository variable.

## Architecture

```
src/
  config/env.ts           Configuration and budgets (single source of truth)
  api/                    HTTP service layer
    BaseApi.ts              Template Method: sending, timing, parsing and contract validation
    CrudApi.ts              Generic REST repository (list/create/update/delete)
    ResourceApis.ts         CarrerasApi, MateriasApi, EstudiantesApi, DashboardApi
  schemas/                Zod contracts (derived from database.sql and real responses)
  builders/               Fluent test data builders (aCarrera().with({...}).build())
  pages/                  Page Objects
    BasePage.ts             Shared layout; open() waits for the view's APIs
    CrudPage.ts             Common template for the three CRUD modules
    Pages.ts                Dashboard, Carreras, Materias, Estudiantes, Config
  components/             Page Component Objects: Sidebar, Header, DataTable, FormModal, Toast
  fixtures/index.ts       Dependency injection (pages, APIs, data, mock, consoleErrors)
  mocks/ApiMocker.ts      page.route to force states (DB down, empty, 500, latency)
  utils/
    knownBug.ts             Defect catalog + test.fail() marking
    a11y.ts                 axe-core with a baseline of known violations
    perf.ts                 Web Vitals, navigation timing, percentiles
    DataRegistry.ts         Test data manager with automatic cleanup
tests/{api,functional,a11y,cross-browser,performance,security}
scripts/cleanup.spec.ts   Manual cleanup of QA-AUTO data
```

**Design patterns applied**

- **Page Object Model + Page Component Objects:** tests never use selectors. Fragile locators (the app's `<label>` elements have no `for`) are isolated in `FormModal.field()`.
- **Fixtures as dependency injection:** each test declares what it needs (`async ({ carrerasPage, data }) => …`) and the lifecycle stays out of the test.
- **Service Object / Repository** for the API, with **Template Method** in `BaseApi`.
- **Builder** for test data that is valid by default, with `withRaw()` and `without()` for negative cases.
- **Contract testing** with typed Zod schemas (TypeScript types are inferred from the schema).
- **Test Data Manager** (`DataRegistry`): isolated, unique, self-cleaning data.
- **API oracle:** the UI is compared with the HTTP response the page itself received, with no hard-coded data.
- **Known-bug as code:** tests assert the correct behavior and are marked with `knownBug('UWP-xxx')`. The suite stays green and Playwright reports *"passed unexpectedly"* when a bug gets fixed.

## Known bugs

The full catalog, with IDs `UWP-001…023`, lives in [`src/utils/knownBug.ts`](src/utils/knownBug.ts), and the analysis in [`TEST_PLAN.md`](TEST_PLAN.md). Every marked test adds an `issue` annotation visible in the HTML report.
