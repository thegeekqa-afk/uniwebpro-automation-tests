# UniwebPro Automation Tests

Suite de automatización con **Playwright + TypeScript** para [UniwebPro](https://uniwebpro.geekqa.net), una aplicación de gestión universitaria (React + Express + MySQL) con módulos de Carreras, Materias y Estudiantes.

Cubre seis tipos de prueba, cada uno en su propio proyecto de Playwright:

| Proyecto | Carpeta | Qué valida |
|---|---|---|
| `api` | `tests/api` | Contrato (Zod), CRUD completo, validaciones negativas, integridad referencial y calidad de datos |
| `functional` | `tests/functional` | Flujos de UI: navegación, tablero (con oráculo de API), CRUD desde formularios, búsqueda, estados vacíos y de error (API simulada) |
| `a11y` | `tests/a11y` | WCAG 2.2 AA con axe-core (con baseline) + teclado, foco, encabezados, `lang`, `aria-current` |
| `cross-*` | `tests/cross-browser` | Smoke en Chromium, Firefox, WebKit, Pixel 7 e iPhone 15: render, formularios nativos, responsive, navegación móvil |
| `performance` | `tests/performance` | Latencia p50/p95 de API, concurrencia ligera, compresión, Core Web Vitals (LCP, CLS, TTFB), presupuesto de JS y caché |
| `security` | `tests/security` | HTTPS, cabeceras, CORS, autenticación, fuga de errores de BD, XSS almacenado, inyección SQL |

## Inicio rápido

```bash
npm ci
npx playwright install chromium firefox webkit
cp .env.example .env          # opcional: BASE_URL, presupuestos de rendimiento

npm run test:smoke            # ~1 min, solo lectura
npm test                      # todo excepto @write (solo lectura)
npm run test:all              # todo, incluidas las pruebas que escriben datos
npm run report                # abre el reporte HTML
```

| Script | Uso |
|---|---|
| `test:api` · `test:functional` · `test:a11y` · `test:security` | Un tipo de prueba |
| `test:cross` | Matriz de 5 navegadores/dispositivos |
| `test:perf` | Rendimiento en serie (1 worker) |
| `test:write` | Solo las pruebas `@write` |
| `cleanup` | Borra datos huérfanos `QA-AUTO` (p. ej. tras abortar una ejecución) |
| `typecheck` | `tsc --noEmit` |

### Escritura de datos

Las pruebas que crean, editan o borran datos llevan la etiqueta `@write` y **se omiten salvo con `ALLOW_WRITE=true`**. Todo dato creado lleva el prefijo `QA-AUTO` y un sufijo único por ejecución, y el fixture `data` lo elimina al terminar cada test (también si falla), en orden de dependencias: estudiantes → materias → carreras.

### Etiquetas

`@smoke` `@api` `@functional` `@a11y` `@cross-browser` `@performance` `@security` `@write` `@negative` `@mock`. Ejemplo: `npx playwright test --grep "@api" --grep-invert "@write"`.

## Arquitectura

```
src/
  config/env.ts           Configuración y presupuestos (única fuente de verdad)
  api/                    Capa de servicios HTTP
    BaseApi.ts              Template Method: envío, tiempos, parseo y validación de contrato
    CrudApi.ts              Repositorio REST genérico (list/create/update/delete)
    ResourceApis.ts         CarrerasApi, MateriasApi, EstudiantesApi, DashboardApi
  schemas/                Contratos Zod (derivados de database.sql y respuestas reales)
  builders/               Builders fluidos de datos de prueba (aCarrera().with({...}).build())
  pages/                  Page Objects
    BasePage.ts             Layout compartido, open() espera las APIs de la vista
    CrudPage.ts             Plantilla común de los tres módulos CRUD
    Pages.ts                Dashboard, Carreras, Materias, Estudiantes, Config
  components/             Page Component Objects: Sidebar, Header, DataTable, FormModal, Toast
  fixtures/index.ts       Inyección de dependencias (pages, APIs, data, mock, consoleErrors)
  mocks/ApiMocker.ts      page.route para forzar estados (BD caída, vacíos, 500, latencia)
  utils/
    knownBug.ts             Catálogo de defectos + marcado test.fail()
    a11y.ts                 axe-core con baseline de violaciones conocidas
    perf.ts                 Web Vitals, navigation timing, percentiles
    DataRegistry.ts         Gestor de datos de prueba con limpieza automática
tests/{api,functional,a11y,cross-browser,performance,security}
scripts/cleanup.spec.ts   Limpieza manual de datos QA-AUTO
```

**Patrones de diseño aplicados**

- **Page Object Model + Page Component Objects:** los tests nunca usan selectores. Los locators frágiles (los `<label>` de la app no tienen `for`) quedan aislados en `FormModal.field()`.
- **Fixtures como inyección de dependencias:** cada test declara lo que necesita (`async ({ carrerasPage, data }) => …`) y el ciclo de vida queda fuera del test.
- **Service Object / Repository** para la API, con **Template Method** en `BaseApi`.
- **Builder** para datos de prueba válidos por defecto, con `withRaw()` y `without()` para casos negativos.
- **Contract testing** con esquemas Zod tipados (los tipos de TypeScript se infieren del esquema).
- **Test Data Manager** (`DataRegistry`): datos aislados, únicos y autolimpiables.
- **Oráculo de API:** la UI se compara con la respuesta HTTP que recibió la propia página, sin datos fijos.
- **Known-bug as code:** las pruebas afirman el comportamiento correcto y se marcan con `knownBug('UWP-xxx')`. La suite queda en verde y Playwright avisa con *"passed unexpectedly"* cuando un bug se corrige.

## Bugs conocidos

El catálogo completo, con los IDs `UWP-001…023`, está en [`src/utils/knownBug.ts`](src/utils/knownBug.ts), y el análisis en [`TEST_PLAN.md`](TEST_PLAN.md). Cada test marcado agrega una anotación `issue` visible en el reporte HTML.
