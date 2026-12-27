const fs = require('fs');
const path = require('path');
const express = require('express');

const router = express.Router();
const SPEC_PATH = path.resolve(__dirname, '../../../docs/openapi.yaml');

const DOCS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>payNEXT API Documentation</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; color: #0F172A; }
      code, pre { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 0.15rem 0.35rem; }
      pre { padding: 1rem; overflow-x: auto; font-size: 0.85rem; }
      a { color: #3B5BDB; }
    </style>
  </head>
  <body>
    <h1>payNEXT API Documentation (OpenAPI 3.0.3)</h1>
    <p>Staging-only documentation. Raw specification: <a href="/api/v1/openapi.yaml">/api/v1/openapi.yaml</a></p>
    <pre id="spec">Loading OpenAPI spec...</pre>
    <script>
      fetch('/api/v1/openapi.yaml').then(r => r.text()).then(t => { document.getElementById('spec').textContent = t; });
    </script>
  </body>
</html>`;

router.get('/openapi.yaml', (req, res, next) => {
  fs.readFile(SPEC_PATH, 'utf8', (err, content) => {
    if (err) return next(err);
    res.type('application/yaml').send(content);
  });
});

router.get('/docs', (req, res) => {
  res.type('text/html').send(DOCS_HTML);
});

module.exports = router;
