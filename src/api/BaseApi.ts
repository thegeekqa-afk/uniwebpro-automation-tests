import { APIRequestContext, APIResponse, test } from '@playwright/test';
import { ZodType } from 'zod';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface ApiResult<T> {
  response: APIResponse;
  status: number;
  body: T;
  durationMs: number;
  contentType: string;
}

/**
 * Cliente HTTP base (Template Method): centraliza el envío, la medición de latencia,
 * el parseo de JSON y la validación de contrato con Zod. Cada envío aparece como un
 * `test.step` en el reporte. Los clientes concretos solo declaran sus endpoints.
 */
export abstract class BaseApi {
  constructor(protected readonly request: APIRequestContext) {}

  /** Envío sin validación de contrato: para pruebas negativas y de seguridad. */
  async raw<T = unknown>(method: HttpMethod, path: string, data?: unknown, headers?: Record<string, string>): Promise<ApiResult<T>> {
    return this.send<T>(method, path, data, undefined, headers);
  }

  protected async send<T>(
    method: HttpMethod,
    path: string,
    data?: unknown,
    schema?: ZodType<T>,
    headers?: Record<string, string>,
  ): Promise<ApiResult<T>> {
    return test.step(`${method} ${path}`, async () => {
      const started = performance.now();
      const response = await this.request.fetch(path, {
        method,
        headers,
        ...(data === undefined ? {} : typeof data === 'string' ? { data, headers: { 'Content-Type': 'application/json', ...headers } } : { data }),
      });
      const durationMs = Math.round(performance.now() - started);
      const contentType = response.headers()['content-type'] ?? '';
      const text = await response.text();
      let body: unknown = text;
      if (contentType.includes('application/json')) {
        try {
          body = text ? JSON.parse(text) : undefined;
        } catch {
          /* JSON inválido: se conserva el texto para el assert del test */
        }
      }
      // El contrato se valida solo en respuestas exitosas; los negativos los valida cada test.
      const parsed = schema && response.ok() ? schema.parse(body) : (body as T);
      return { response, status: response.status(), body: parsed, durationMs, contentType };
    });
  }
}
