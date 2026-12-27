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
  it('serves rendered HTML docs (no inline scripts) and packaged OpenAPI specs when ENABLE_API_DOCS=true', async () => {
    const app = loadAppWithEnv({ NODE_ENV: 'production', ENABLE_API_DOCS: 'true' });

    const html = await request(app).get('/api/v1/docs');
    expect(html.status).toBe(200);
    expect(html.headers['content-type']).toMatch(/text\/html/);
    expect(html.text).toContain('payNEXT Digital Wallet API');
    expect(html.text).toContain('/transfers');
    expect(html.text).toContain('v1.0.0');
    expect(html.text).toContain('<script src="/api/v1/docs.js" defer></script>');
    expect(html.text).not.toMatch(/<script>(?!<\/script>)/i);

    const yaml = await request(app).get('/api/v1/openapi.yaml');
    expect(yaml.status).toBe(200);
    expect(yaml.headers['content-type']).toMatch(/application\/yaml/);
    expect(yaml.text).toContain('openapi: 3.0.3');

    const json = await request(app).get('/api/v1/openapi.json');
    expect(json.status).toBe(200);
    expect(json.headers['content-type']).toMatch(/application\/json/);
    expect(json.body.openapi).toBe('3.0.3');

    const js = await request(app).get('/api/v1/docs.js');
    expect(js.status).toBe(200);
    expect(js.headers['content-type']).toMatch(/application\/javascript/);
  });

  it('returns 404 for docs and spec routes in production config by default', async () => {
    const app = loadAppWithEnv({ NODE_ENV: 'production', ENABLE_API_DOCS: undefined });

    expect((await request(app).get('/api/v1/docs')).status).toBe(404);
    expect((await request(app).get('/api/v1/openapi.yaml')).status).toBe(404);
    expect((await request(app).get('/api/v1/openapi.json')).status).toBe(404);
    expect((await request(app).get('/api/v1/docs.js')).status).toBe(404);
  });
});
