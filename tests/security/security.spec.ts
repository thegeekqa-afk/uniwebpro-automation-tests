import { test, expect } from '@fixtures';
import { aCarrera, anEstudiante } from '@builders/index';
import { knownBug } from '@utils/knownBug';
import { env } from '@config/env';

/**
 * Basic (non-intrusive) security: headers, information exposure, stored XSS
 * and malicious input. It is not a substitute for a pentest.
 */
test.describe('Security', { tag: '@security' }, () => {
  test('HTTPS is enforced: HTTP redirects to HTTPS', async ({ request }) => {
    const response = await request.get(env.baseUrl.replace(/^https:/, 'http:') + '/', { maxRedirects: 0, failOnStatusCode: false });
    expect([301, 302, 307, 308]).toContain(response.status());
    expect(response.headers()['location']).toMatch(/^https:\/\//);
  });

  test('security headers are present on the document', async ({ request }) => {
    knownBug('UWP-014');
    const headers = (await request.get('/')).headers();

    expect.soft(headers['strict-transport-security'], 'HSTS').toBeDefined();
    expect.soft(headers['x-content-type-options'], 'X-Content-Type-Options').toBe('nosniff');
    expect.soft(headers['x-frame-options'] ?? headers['content-security-policy'], 'anti-clickjacking').toMatch(/DENY|SAMEORIGIN|frame-ancestors/i);
    expect.soft(headers['referrer-policy'], 'Referrer-Policy').toBeDefined();
    expect(headers['x-powered-by'], 'X-Powered-By exposes the technology').toBeUndefined();
  });

  test('API errors do not expose internal database details', { tag: '@write' }, async ({ carrerasApi }) => {
    knownBug('UWP-013');
    const { body } = await carrerasApi.raw<{ error?: string }>('POST', carrerasApi.path, {});
    expect(JSON.stringify(body)).not.toMatch(/Column '|Duplicate entry|for key|SQL|ER_/i);
  });

  test('CORS does not allow any origin on write endpoints', async ({ request }) => {
    const preflight = await request.fetch('/api/carreras', {
      method: 'OPTIONS',
      headers: { Origin: 'https://malicious-site.example', 'Access-Control-Request-Method': 'DELETE' },
    });
    const allowOrigin = preflight.headers()['access-control-allow-origin'];
    knownBug('UWP-021', allowOrigin === '*');
    expect(allowOrigin).not.toBe('*');
  });

  test('the write API requires authentication', async ({ http }) => {
    // Without credentials, deleting a non-existent id should respond 401/403, never 200.
    const { status } = await http.raw('DELETE', '/api/carreras/999999999');
    knownBug('UWP-022', status === 200);
    expect([401, 403]).toContain(status);
  });

  test('stored XSS: HTML content in a record is rendered as text', { tag: '@write' }, async ({ carrerasPage, data, page }) => {
    const payload = `<img src=x onerror="window.__xss=1">QA-XSS`;
    const carrera = await data.createCarrera(aCarrera().with({ nombre: payload }).build());
    await carrerasPage.open();

    await expect(carrerasPage.table.row(carrera.codigo)).toContainText(payload);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await expect(carrerasPage.table.row(carrera.codigo).locator('img[src="x"]')).toHaveCount(0);
  });

  test('SQL injection in text fields is stored literally', { tag: '@write' }, async ({ estudiantesApi, data }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    const injection = "Robert'); DROP TABLE estudiantes;--";
    const e = await data.createEstudiante(anEstudiante(carrera.id).with({ apellidos: injection }).build());

    expect((await estudiantesApi.findById(e.id))?.apellidos).toBe(injection);
    expect((await estudiantesApi.list()).status).toBe(200);
  });

  test('a photo URL with javascript: is not executed', { tag: '@write' }, async ({ estudiantesPage, data, page }) => {
    const carrera = await data.createCarrera(aCarrera().build());
    const e = await data.createEstudiante(anEstudiante(carrera.id).with({ foto_url: 'javascript:window.__xss=1' }).build());
    await estudiantesPage.open();

    await expect(estudiantesPage.table.row(e.numero_documento)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });
});
