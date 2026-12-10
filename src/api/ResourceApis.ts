import { APIRequestContext } from '@playwright/test';
import { CrudApi } from './CrudApi';
import { BaseApi, ApiResult } from './BaseApi';
import {
  Carrera,
  CarreraCreatedSchema,
  CarreraInput,
  CarreraListSchema,
  CarreraUpdatedSchema,
} from '@schemas/carrera.schema';
import { Materia, MateriaCreatedSchema, MateriaInput, MateriaListSchema } from '@schemas/materia.schema';
import { Estudiante, EstudianteCreatedSchema, EstudianteInput, EstudianteListSchema } from '@schemas/estudiante.schema';
import { Activity, ActivityListSchema, Stats, StatsSchema, Trend, TrendListSchema } from '@schemas/dashboard.schema';
import { z } from 'zod';

type Created<T> = T & { id: number };

export class CarrerasApi extends CrudApi<CarreraInput, Carrera, Created<CarreraInput>> {
  protected readonly resource = 'carreras';
  constructor(request: APIRequestContext) {
    super(request, { list: CarreraListSchema, created: CarreraCreatedSchema, updated: CarreraUpdatedSchema });
  }

  async findByCodigo(codigo: string): Promise<Carrera | undefined> {
    return (await this.all()).find((c) => c.codigo === codigo);
  }
}

/** Materias no tiene PUT en el backend (la UI tampoco permite editar). */
export class MateriasApi extends CrudApi<MateriaInput, Materia, Created<MateriaInput>> {
  protected readonly resource = 'materias';
  constructor(request: APIRequestContext) {
    super(request, { list: MateriaListSchema, created: MateriaCreatedSchema });
  }

  async findByCodigo(codigo: string): Promise<Materia | undefined> {
    return (await this.all()).find((m) => m.codigo === codigo);
  }
}

export class EstudiantesApi extends CrudApi<EstudianteInput, Estudiante, Created<EstudianteInput>> {
  protected readonly resource = 'estudiantes';
  constructor(request: APIRequestContext) {
    super(request, { list: EstudianteListSchema, created: EstudianteCreatedSchema, updated: z.unknown() });
  }

  async findByDocumento(numero: string): Promise<Estudiante | undefined> {
    return (await this.all()).find((e) => e.numero_documento === numero);
  }
}

/** Endpoints de solo lectura que alimentan el Tablero. */
export class DashboardApi extends BaseApi {
  stats(): Promise<ApiResult<Stats>> {
    return this.send('GET', '/api/stats', undefined, StatsSchema);
  }

  trends(): Promise<ApiResult<Trend[]>> {
    return this.send('GET', '/api/trends', undefined, TrendListSchema);
  }

  activities(): Promise<ApiResult<Activity[]>> {
    return this.send('GET', '/api/activities', undefined, ActivityListSchema);
  }
}

/** Cliente genérico para pruebas de rutas arbitrarias (seguridad, 404, etc.). */
export class HttpClient extends BaseApi {}
