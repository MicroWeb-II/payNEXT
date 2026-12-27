const path = require('path');
const express = require('express');
const swagger = require('swagger-ui-dist');

const router = express.Router();
const assets = swagger.getAbsoluteFSPath();

router.get('/openapi.yaml', (_req, res) => {
  res.type('application/yaml').sendFile(path.resolve(__dirname, '../../../docs/openapi.yaml'));
});

for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
  router.get('/docs/' + file, (_req, res) => res.sendFile(path.join(assets, file)));
}

router.get('/docs/init.js', (_req, res) => {
  res.type('js').send(`SwaggerUIBundle({
    url: '/api/v1/openapi.yaml',
    dom_id: '#swagger-ui',
    validatorUrl: null,
    supportedSubmitMethods: []
  });`);
});

router.get('/docs', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>payNEXT API Documentation</title>
    <link rel="stylesheet" href="/api/v1/docs/swagger-ui.css">
    <script defer src="/api/v1/docs/swagger-ui-bundle.js"></script>
    <script defer src="/api/v1/docs/init.js"></script>
  </head>
  <body><div id="swagger-ui"></div></body>
</html>`);
});

module.exports = router;
