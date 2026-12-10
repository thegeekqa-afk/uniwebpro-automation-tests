# Plan de pruebas y hallazgos: UniwebPro

**Entorno:** https://uniwebpro.geekqa.net · **Fecha del análisis:** 2026-12-10

## 1. Sistema bajo prueba

SPA en React 19 (Vite, react-router, framer-motion, Tailwind), servida por Express sobre MySQL (Hostinger).

| Vista | Ruta | API que consume |
|---|---|---|
| Tablero | `/` | `GET /api/stats`, `/api/trends`, `/api/activities` |
| Carreras | `/carreras` | `GET/POST /api/carreras`, `PUT/DELETE /api/carreras/:id` |
| Materias | `/materias` | `GET/POST /api/materias`, `DELETE /api/materias/:id` (sin PUT), `GET /api/carreras` |
| Estudiantes | `/estudiantes` | `GET/POST /api/estudiantes`, `PUT/DELETE /api/estudiantes/:id`, `GET /api/carreras` |
| Configuración | `/config` | Enlazada en el menú, pero sin vista |

**Reglas de datos (`database.sql`):** `carreras.codigo`, `materias.codigo` y `estudiantes.numero_documento` son UNIQUE. Materias tiene FK a carreras con `ON DELETE CASCADE`; estudiantes tiene FK a carreras sin cascada, lo que bloquea el borrado. Los enums de estado son `activa/inactiva` y `activo/inactivo`. No hay autenticación.

## 2. Estrategia

| Nivel | Enfoque | Datos |
|---|---|---|
| API | Contrato Zod, CRUD, negativos, integridad referencial, invariantes del tablero (suma de tendencias = total de estudiantes) | Propios, creados y limpiados por test |
| Funcional UI | Flujos completos contra el backend real + estados forzados con `page.route` | Oráculo: la respuesta que recibe la página |
| Accesibilidad | axe-core WCAG 2.2 AA con baseline + verificaciones de teclado y semántica | Solo lectura |
| Cross-browser | Smoke de lectura en 3 motores y 2 móviles | Solo lectura |
| Rendimiento | p50/p95 por endpoint (8 muestras), 10 peticiones concurrentes, LCP/CLS/TTFB, presupuesto de JS | Solo lectura, sin estrés |
| Seguridad | Cabeceras, HTTPS, CORS, auth, fuga de errores, XSS almacenado, inyección SQL | Propios (`@write`) |

**Criterio de salida:** 0 resultados inesperados. Los defectos conocidos se ejecutan como fallos esperados y no bloquean.

## 3. Resultado de la primera ejecución

156 pruebas: 0 inesperadas, 0 flaky, 1 omitida (limpieza manual). Ningún dato de prueba remanente en la BD.

| Proyecto | Pruebas | OK | Bug conocido |
|---|---|---|---|
| api | 36 | 13 | 23 |
| functional | 42 | 35 | 7 |
| a11y | 15 | 11 | 4 |
| cross-browser (×5) | 40 | 38 | 2 (móvil) |
| performance | 15 | 14 | 1 |
| security | 8 | 4 | 4 |

**Métricas medidas:** LCP 1.0–1.4 s · CLS < 0.01 · TTFB ≈ 420 ms · bundle JS 416 KB (un único chunk) · p95 de API < 1.5 s.

## 4. Hallazgos

### Críticos y altos

| ID | Severidad | Hallazgo |
|---|---|---|
| — | **Crítica** | `server.ts` del repo `uniwebpro1` contiene usuario y contraseña de MySQL en texto plano (commit `62960a5`). El repo es privado, pero la credencial queda en el historial: **rotar la contraseña** y leerla de variables de entorno. |
| UWP-022 | Alta | La API no exige autenticación: cualquiera puede crear, editar y borrar datos. |
| UWP-021 | Alta | CORS `*` también en escritura: cualquier sitio puede disparar `DELETE` desde el navegador de un visitante. |
| UWP-003 | Alta | El backend no valida reglas de negocio: acepta créditos o semestres ≤ 0, correos inválidos, fechas futuras y estados fuera del enum (MySQL los guarda vacíos). |
| UWP-009 | Alta | En móvil (< 768 px) la barra lateral se oculta y el botón de menú cambia un estado que nunca se renderiza: **no hay navegación en móvil**. |
| UWP-011 | Alta | La BD ya contiene 60 registros fuera de regla (créditos negativos, nacimientos en 0101 o 2028, etc.). |

### Medios

| ID | Hallazgo |
|---|---|
| UWP-001 | Rutas `/api` inexistentes responden **200 con HTML** en lugar de 404 (el fallback de la SPA captura `/api/*`). |
| UWP-002 | Payload incompleto responde 500 en lugar de 400. |
| UWP-004 | PUT/DELETE sobre un id inexistente responden 200 en lugar de 404. |
| UWP-005 | Duplicados y violaciones de FK responden 500 en lugar de 409. |
| UWP-013 | Los errores exponen el mensaje crudo de MySQL (columnas, índices). |
| UWP-006 | El buscador de Carreras no filtra (input sin `onChange`). |
| UWP-007 | El botón Editar de Materias no hace nada y no existe `PUT /api/materias/:id`. |
| UWP-008 | "Configuración" lleva a una vista vacía. |
| UWP-010 | "Carreras Activas" cuenta también las inactivas. |
| UWP-012 | Al editar un estudiante, la fecha de nacimiento no se precarga (ISO en un `input type=date`). |
| UWP-016 | El formulario acepta fechas de nacimiento futuras (sin `max`). |
| UWP-014 | Faltan HSTS, `X-Content-Type-Options`, anti-clickjacking y `Referrer-Policy`; se expone `X-Powered-By: Express`. |

### Bajos (UX, accesibilidad y rendimiento)

| ID | Hallazgo |
|---|---|
| UWP-015 | Carreras y Materias muestran errores con `alert()` nativo (Estudiantes usa notificaciones). |
| UWP-017 | El enlace activo del menú no expone `aria-current="page"`. |
| UWP-018 | 23 botones de solo ícono sin nombre accesible (editar, eliminar, cerrar, menú, notificaciones). |
| UWP-019 | Los `<label>` no están asociados a sus campos. |
| UWP-020 | `<html lang="en">` con contenido en español. |
| UWP-023 | Los assets con hash se sirven con `max-age=0`: cada visita revalida JS y CSS. |

## 5. Riesgos y fuera de alcance

- **Pruebas de carga o estrés:** fuera de alcance por tratarse de un entorno compartido; la concurrencia se limita a 10 peticiones.
- **Regresión visual:** no se incluye porque el tablero muestra datos vivos (actividades, tiempos relativos). Se puede agregar con `mock` para fijar los datos.
- **Listados sin paginación:** `/api/estudiantes` devuelve todos los registros. La prueba de tamaño de respuesta alerta antes de que afecte a la UI.
