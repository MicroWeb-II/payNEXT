const request = require('supertest');

function loadAppWithEnv(env) {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevDocs = process.env.ENABLE_API_DOCS;
  process.env.NODE_ENV = env.NODE_ENV;
  if (env.ENABLE_API_DOCS === undefined) {
    delete process.env.ENABLE_API_DOCS;
  } else {
    process.env.ENABLE_API_DOCS = env.ENABLE_API_DOCS;
  }
  jest.resetModules();
  const app = require('../../src/app');
  process.env.NODE_ENV = prevNodeEnv;
  if (prevDocs === undefined) delete process.env.ENABLE_API_DOCS;
  else process.env.ENABLE_API_DOCS = prevDocs;
  return app;
}

describe('API docs staging-only gate', () => {
  it('serves /api/v1/docs and /api/v1/openapi.yaml when ENABLE_API_DOCS=true', async () => {
    const app = loadAppWithEnv({ NODE_ENV: 'production', ENABLE_API_DOCS: 'true' });

    const html = await request(app).get('/api/v1/docs');
    expect(html.status).toBe(200);
    expect(html.text).toContain('OpenAPI 3.0.3');

    const yaml = await request(app).get('/api/v1/openapi.yaml');
    expect(yaml.status).toBe(200);
    expect(yaml.text).toContain('openapi: 3.0.3');
  });

  it('returns 404 for /api/v1/docs and /api/v1/openapi.yaml in production by default', async () => {
    const app = loadAppWithEnv({ NODE_ENV: 'production', ENABLE_API_DOCS: undefined });

    const html = await request(app).get('/api/v1/docs');
    expect(html.status).toBe(404);

    const yaml = await request(app).get('/api/v1/openapi.yaml');
    expect(yaml.status).toBe(404);
  });
});
