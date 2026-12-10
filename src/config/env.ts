import * as dotenv from 'dotenv';

dotenv.config({ quiet: true });

const bool = (value: string | undefined, fallback = false): boolean =>
  value === undefined ? fallback : ['1', 'true', 'yes'].includes(value.toLowerCase());

const num = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && value !== '' && value !== undefined ? n : fallback;
};

/** Configuración centralizada de la suite (una sola fuente de verdad). */
export const env = {
  baseUrl: (process.env.BASE_URL ?? 'https://uniwebpro.geekqa.net').replace(/\/$/, ''),
  allowWrite: bool(process.env.ALLOW_WRITE),
  isCI: bool(process.env.CI),
  /** Identificador de ejecución: todo dato creado por la suite lleva este sufijo. */
  runId: process.env.RUN_ID ?? new Date().toISOString().replace(/\D/g, '').slice(2, 14),
  budgets: {
    apiSlaMs: num(process.env.API_SLA_MS, 1500),
    pageLoadMs: num(process.env.PAGE_LOAD_BUDGET_MS, 4000),
    lcpMs: num(process.env.LCP_BUDGET_MS, 2500),
    clsMax: 0.1,
    jsBundleKb: num(process.env.JS_BUNDLE_BUDGET_KB, 500),
  },
} as const;

/** Constantes del dominio (derivadas de server.ts, database.sql y los componentes React). */
export const APP = {
  /** Prefijo de todos los datos de prueba: permite identificarlos y limpiarlos. */
  qaPrefix: 'QA-AUTO',
  maxActivities: 5,
  routes: {
    dashboard: '/',
    carreras: '/carreras',
    materias: '/materias',
    estudiantes: '/estudiantes',
    config: '/config',
  },
  tiposDocumento: ['DNI', 'Pasaporte', 'Carnet de Extranjería'],
} as const;
