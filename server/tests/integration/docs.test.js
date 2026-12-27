const request = require('supertest');

function loadApp(deployEnv, enabled) {
  const previous = process.env;
  try {
    process.env = { ...previous, NODE_ENV: 'production', DEPLOY_ENV: deployEnv, ENABLE_API_DOCS: enabled };
    jest.resetModules();
    return require('../../src/app');
  } finally {
    process.env = previous;
  }
}

describe('staging API documentation', () => {
  test('serves the spec and local Swagger UI assets with the existing security policy', async () => {
    const app = loadApp('staging', 'true');
    const html = await request(app).get('/api/v1/docs').expect(200);
    expect(html.text).toContain('/api/v1/docs/swagger-ui-bundle.js');
    expect(html.headers['content-security-policy']).toContain("script-src 'self'");
    const script = await request(app).get('/api/v1/docs/init.js').expect(200);
    expect(script.text).toContain('/api/v1/openapi.yaml');
    await request(app).get('/api/v1/docs/swagger-ui.css').expect(200);
    await request(app).get('/api/v1/docs/swagger-ui-bundle.js').expect(200);
    const yaml = await request(app).get('/api/v1/openapi.yaml').expect(200);
    expect(yaml.text).toContain('openapi: 3.0.3');
  });

  test.each([['production', 'true'], ['production', 'false'], ['staging', 'false']])(
    'hides docs in %s when ENABLE_API_DOCS=%s', async (env, enabled) => {
      const app = loadApp(env, enabled);
      for (const route of ['/docs', '/docs/init.js', '/docs/swagger-ui-bundle.js', '/openapi.yaml']) {
        await request(app).get('/api/v1' + route).expect(404);
      }
    },
  );
});
