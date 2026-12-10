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
 * Base HTTP client (Template Method): centralizes sending, latency measurement,
 * JSON parsing and Zod contract validation. Each request shows up as a
 * `test.step` in the report. Concrete clients only declare their endpoints.
 */
export abstract class BaseApi {
  constructor(protected readonly request: APIRequestContext) {}

  /** Request without contract validation: for negative and security tests. */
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
          /* Invalid JSON: keep the text for the test's assertion */
        }
      }
      // The contract is only validated on successful responses; each test validates its negatives.
      const parsed = schema && response.ok() ? schema.parse(body) : (body as T);
      return { response, status: response.status(), body: parsed, durationMs, contentType };
    });
  }
}
