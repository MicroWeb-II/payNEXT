const fs = require('fs');
const path = require('path');
const express = require('express');

const router = express.Router();
const SPEC_YAML_PATH = path.resolve(__dirname, '../../openapi.yaml');
const SPEC_JSON_PATH = path.resolve(__dirname, '../../openapi.json');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderDocsHtml(spec) {
  const title = escapeHtml(spec.info?.title || 'payNEXT API');
  const version = escapeHtml(spec.info?.version || '1.0.0');
  const paths = spec.paths || {};
  const byTag = new Map();

  for (const [routePath, methods] of Object.entries(paths)) {
    for (const [method, op] of Object.entries(methods)) {
      if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
      const tag = (op.tags && op.tags[0]) || 'General';
      if (!byTag.has(tag)) byTag.set(tag, []);
      byTag.get(tag).push({ method: method.toUpperCase(), routePath, op });
    }
  }

  const sections = [];
  for (const [tag, ops] of byTag.entries()) {
    const items = ops
      .map(({ method, routePath, op }) => {
        const params = (op.parameters || [])
          .map((p) => (p.$ref ? `<code>${escapeHtml(p.$ref.split('/').pop())}</code>` : `<code>${escapeHtml(p.name)}</code> (${escapeHtml(p.in)})`))
          .join(', ');
        const responses = Object.entries(op.responses || {})
          .map(([code, r]) => `<li><strong>${escapeHtml(code)}</strong>: ${escapeHtml(r.description || '')}</li>`)
          .join('');
        const auth = op.security ? 'Auth required' : 'Public';
        return `<article class="op" data-search="${escapeHtml(`${tag} ${method} ${routePath} ${op.summary || ''}`.toLowerCase())}">
  <header class="op-head">
    <span class="method m-${escapeHtml(method.toLowerCase())}">${escapeHtml(method)}</span>
    <code class="path">${escapeHtml(routePath)}</code>
    <span class="auth">${escapeHtml(auth)}</span>
  </header>
  <p class="summary">${escapeHtml(op.summary || '')}</p>
  ${params ? `<p class="meta"><strong>Parameters:</strong> ${params}</p>` : ''}
  ${responses ? `<ul class="responses">${responses}</ul>` : ''}
</article>`;
      })
      .join('\n');
    sections.push(`<section class="tag-group"><h2>${escapeHtml(tag)}</h2>${items}</section>`);
  }

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} — Documentation</title>
    <link rel="stylesheet" href="/api/v1/docs.css" />
  </head>
  <body>
    <main class="wrap">
      <header class="page-head">
        <h1>${title} <span class="badge">v${version}</span></h1>
        <p class="lead">Staging-only interactive OpenAPI ${escapeHtml(spec.openapi || '3.0.3')} reference.
          Download: <a href="/api/v1/openapi.yaml">openapi.yaml</a> · <a href="/api/v1/openapi.json">openapi.json</a></p>
        <label class="search-label" for="endpoint-filter">Filter endpoints</label>
        <input id="endpoint-filter" type="search" placeholder="Filter by path, method, or tag..." />
      </header>
      ${sections.join('\n')}
    </main>
    <script src="/api/v1/docs.js" defer></script>
  </body>
</html>`;
}

const DOCS_CSS = `
body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #F8FAFC; color: #0F172A; }
.wrap { max-width: 960px; margin: 0 auto; padding: 2rem 1rem 4rem; }
.page-head { margin-bottom: 2rem; border-bottom: 1px solid #E2E8F0; padding-bottom: 1.5rem; }
.badge { font-size: 0.75rem; background: #EEF2FF; color: #3B5BDB; border: 1px solid #C7D2FE; border-radius: 999px; padding: 0.2rem 0.6rem; vertical-align: middle; }
.lead { color: #475569; }
a { color: #3B5BDB; }
.search-label { display: block; font-size: 0.85rem; font-weight: 600; margin-top: 1rem; }
#endpoint-filter { width: 100%; max-width: 420px; padding: 0.55rem 0.75rem; margin-top: 0.35rem; border: 1px solid #CBD5E1; border-radius: 8px; }
.tag-group { margin-top: 2rem; }
.op { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 1rem; margin-bottom: 0.75rem; }
.op.hidden { display: none; }
.op-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.method { font-size: 0.75rem; font-weight: 700; padding: 0.15rem 0.5rem; border-radius: 6px; background: #EEF2FF; color: #3B5BDB; }
.path { font-weight: 600; }
.auth { margin-left: auto; font-size: 0.75rem; color: #64748B; }
.summary { margin: 0.5rem 0; color: #0F172A; }
.meta { font-size: 0.85rem; color: #475569; margin: 0.25rem 0; }
.responses { margin: 0.4rem 0 0; padding-left: 1.25rem; font-size: 0.85rem; color: #475569; }
`;

const DOCS_JS = `
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('endpoint-filter');
  if (!input) return;
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    document.querySelectorAll('.op').forEach((node) => {
      const hay = node.getAttribute('data-search') || '';
      node.classList.toggle('hidden', q !== '' && !hay.includes(q));
    });
  });
});
`;

router.get('/openapi.yaml', (req, res, next) => {
  fs.readFile(SPEC_YAML_PATH, 'utf8', (err, content) => {
    if (err) return next(err);
    res.type('application/yaml').send(content);
  });
});

router.get('/openapi.json', (req, res, next) => {
  fs.readFile(SPEC_JSON_PATH, 'utf8', (err, content) => {
    if (err) return next(err);
    res.type('application/json').send(content);
  });
});

router.get('/docs.css', (req, res) => {
  res.type('text/css').send(DOCS_CSS);
});

router.get('/docs.js', (req, res) => {
  res.type('application/javascript').send(DOCS_JS);
});

router.get('/docs', (req, res, next) => {
  fs.readFile(SPEC_JSON_PATH, 'utf8', (err, content) => {
    if (err) return next(err);
    const spec = JSON.parse(content);
    res.type('text/html').send(renderDocsHtml(spec));
  });
});

module.exports = router;
