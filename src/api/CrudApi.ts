import { APIRequestContext } from '@playwright/test';
import { ZodType } from 'zod';
import { ApiResult, BaseApi } from './BaseApi';
import { DeletedSchema } from '@schemas/dashboard.schema';

export interface CrudSchemas<TInput, TEntity, TCreated> {
  list: ZodType<TEntity[]>;
  created: ZodType<TCreated>;
  updated?: ZodType<unknown>;
}

/**
 * Repositorio REST genérico para /api/<recurso>. El backend solo expone
 * GET (lista), POST, PUT/:id y DELETE/:id; no existe GET por id, así que `findById`
 * busca en la lista.
 */
export abstract class CrudApi<TInput, TEntity extends { id: number }, TCreated extends { id: number }> extends BaseApi {
  protected abstract readonly resource: string;

  constructor(
    request: APIRequestContext,
    private readonly schemas: CrudSchemas<TInput, TEntity, TCreated>,
  ) {
    super(request);
  }

  get path(): string {
    return `/api/${this.resource}`;
  }

  list(): Promise<ApiResult<TEntity[]>> {
    return this.send('GET', this.path, undefined, this.schemas.list);
  }

  async all(): Promise<TEntity[]> {
    return (await this.list()).body;
  }

  async findById(id: number): Promise<TEntity | undefined> {
    return (await this.all()).find((e) => e.id === Number(id));
  }

  create(input: TInput | Record<string, unknown>): Promise<ApiResult<TCreated>> {
    return this.send('POST', this.path, input, this.schemas.created);
  }

  update(id: number | string, input: TInput | Record<string, unknown>): Promise<ApiResult<unknown>> {
    return this.send('PUT', `${this.path}/${id}`, input, this.schemas.updated);
  }

  delete(id: number | string): Promise<ApiResult<{ message: string }>> {
    return this.send('DELETE', `${this.path}/${id}`, undefined, DeletedSchema);
  }
}
