import { test } from '@playwright/test';
import { CarrerasApi, EstudiantesApi, MateriasApi } from '@api/ResourceApis';
import { CarreraInput } from '@schemas/carrera.schema';
import { MateriaInput } from '@schemas/materia.schema';
import { EstudianteInput } from '@schemas/estudiante.schema';

type Kind = 'estudiantes' | 'materias' | 'carreras';

/**
 * Test Data Manager: crea datos de precondición por API y registra todo lo que la
 * prueba genera (por API o por UI). En el teardown del fixture elimina en orden de
 * dependencias (estudiantes → materias → carreras), aunque la prueba haya fallado.
 */
export class DataRegistry {
  private readonly created: Record<Kind, Set<number>> = { estudiantes: new Set(), materias: new Set(), carreras: new Set() };

  constructor(
    readonly carreras: CarrerasApi,
    readonly materias: MateriasApi,
    readonly estudiantes: EstudiantesApi,
  ) {}

  track(kind: Kind, id: number | string | undefined): void {
    if (id !== undefined && id !== null && !Number.isNaN(Number(id))) this.created[kind].add(Number(id));
  }

  async createCarrera(input: CarreraInput) {
    const { body, status } = await this.carreras.create(input);
    if (status !== 201) throw new Error(`Precondición fallida: POST /api/carreras → ${status}`);
    this.track('carreras', body.id);
    return body;
  }

  async createMateria(input: MateriaInput) {
    const { body, status } = await this.materias.create(input);
    if (status !== 201) throw new Error(`Precondición fallida: POST /api/materias → ${status}`);
    this.track('materias', body.id);
    return body;
  }

  async createEstudiante(input: EstudianteInput) {
    const { body, status } = await this.estudiantes.create(input);
    if (status !== 201) throw new Error(`Precondición fallida: POST /api/estudiantes → ${status}`);
    this.track('estudiantes', body.id);
    return body;
  }

  async cleanup(): Promise<void> {
    const total = Object.values(this.created).reduce((n, s) => n + s.size, 0);
    if (!total) return;
    await test.step(`Limpieza de datos de prueba (${total})`, async () => {
      for (const id of this.created.estudiantes) await this.estudiantes.delete(id).catch(() => undefined);
      for (const id of this.created.materias) await this.materias.delete(id).catch(() => undefined);
      for (const id of this.created.carreras) await this.carreras.delete(id).catch(() => undefined);
      for (const s of Object.values(this.created)) s.clear();
    });
  }
}
