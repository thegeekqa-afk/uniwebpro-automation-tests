import { APP, env } from '@config/env';
import { CarreraInput } from '@schemas/carrera.schema';
import { MateriaInput } from '@schemas/materia.schema';
import { EstudianteInput } from '@schemas/estudiante.schema';

let seq = 0;

/** Unique suffix per run + worker + sequence: avoids clashes with `UNIQUE(codigo)`. */
export const uniqueSuffix = (): string =>
  `${env.runId}${process.env.TEST_WORKER_INDEX ?? '0'}${(++seq).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase();

/**
 * Fluent builder (Builder pattern): produces a valid payload by default and
 * lets you override only what the test needs (`.with({...})`).
 */
abstract class Builder<T> {
  protected data: T;

  constructor(defaults: T) {
    this.data = defaults;
  }

  with(overrides: Partial<T>): this {
    this.data = { ...this.data, ...overrides };
    return this;
  }

  /** For negative tests: removes fields or assigns them out-of-contract values. */
  withRaw(overrides: Record<string, unknown>): Record<string, unknown> {
    return { ...this.data, ...overrides };
  }

  without(...keys: (keyof T)[]): Record<string, unknown> {
    const copy = { ...this.data } as Record<string, unknown>;
    for (const k of keys) delete copy[k as string];
    return copy;
  }

  build(): T {
    return { ...this.data };
  }
}

export class CarreraBuilder extends Builder<CarreraInput> {
  constructor() {
    const s = uniqueSuffix();
    super({
      nombre: `${APP.qaPrefix} Carrera ${s}`,
      codigo: `QA${s}`,
      facultad: 'QA Faculty',
      descripcion: 'Created by the automated suite',
      duracion_semestres: 10,
      estado: 'activa',
    });
  }
}

export class MateriaBuilder extends Builder<MateriaInput> {
  constructor(carreraId = 1) {
    const s = uniqueSuffix();
    super({
      nombre: `${APP.qaPrefix} Materia ${s}`,
      codigo: `QM${s}`,
      creditos: 4,
      semestre: 1,
      descripcion: 'Created by the automated suite',
      carrera_id: carreraId,
      estado: 'activa',
    });
  }
}

export class EstudianteBuilder extends Builder<EstudianteInput> {
  constructor(carreraId = 1) {
    const s = uniqueSuffix();
    super({
      nombres: APP.qaPrefix,
      apellidos: `Student ${s}`,
      tipo_documento: 'DNI',
      numero_documento: `9${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`,
      correo: `qa.${s.toLowerCase()}@example.com`,
      telefono: '3001234567',
      fecha_nacimiento: '2000-01-15',
      direccion: '123 QA Street',
      carrera_id: carreraId,
      estado: 'activo',
      foto_url: '',
    });
  }
}

export const aCarrera = () => new CarreraBuilder();
export const aMateria = (carreraId?: number) => new MateriaBuilder(carreraId);
export const anEstudiante = (carreraId?: number) => new EstudianteBuilder(carreraId);
