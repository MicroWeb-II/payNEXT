# payNEXT Website (`web/`)

Production marketing website and interactive product UI for **payNEXT**, built with Vite, React, TypeScript (strict), Tailwind CSS (compiled at build time), React Router, and self-hosted Inter (`@fontsource/inter`).

## Commands

Run from `web/` (Node 22+ / Node 24 recommended):

```bash
npm ci              # Install dependencies from package-lock.json
npm run dev         # Start local Vite dev server (http://localhost:5173)
npm run lint        # Run ESLint
npm run format:check # Verify Prettier formatting
npm run typecheck   # Run TypeScript strict check (no emit)
npm run build       # Type-check and build static assets into web/dist/
npm run test:run    # Run Vitest + React Testing Library unit tests
```

## Routes

| Route | Page | Description |
| --- | --- | --- |
| `/` | Landing | Responsive 10-section marketing page with interactive tabs and fee calculator |
| `/signup` | Sign up | 3-step flow (`Details` → `Verify` → `Ready`) with strength bar, OTP auto-advance, and ticker panel |
| `/login` | Log in | Split-layout sign-in form consistent with sign-up |
| `/dashboard` | Dashboard | Balance card, BDT/USD toggle, Send/Request/Scan actions, activity filters, empty state, weekly spend chart |
| `/terms` | Terms | Terms of Service |
| `/privacy` | Privacy | Privacy Policy |
| `/licenses` | Licenses | Open-source dependencies and font licenses |
| `*` | Not found | Friendly 404 with link back to `/` |

## Brand Assets

| Asset | Source | Public Path | Notes |
| --- | --- | --- | --- |
| Primary logo | `assets/payNEXT_logo.png` | `web/public/brand/payNEXT_logo.png` | Byte-for-byte copy; original untouched; rendered on `#EEF2FF` chip on dark `#0B1220` bands |
| Favicon | `assets/payNEXT_logo.png` | `web/public/favicon.png`, `web/public/favicon-32x32.png` | Derived uniformly (uncropped, un-recolored) because no separate favicon existed in repo |
| Apple touch / PWA icons | `assets/payNEXT_logo.png` | `web/public/apple-touch-icon.png`, `web/public/icon-192.png`, `web/public/icon-512.png` | Wired in `index.html` and `public/site.webmanifest` |

## Static Deployment (Caddy / Nginx)

`npm run build` outputs pure static files to `web/dist/` with hashed JS/CSS bundles and no server runtime required. Serve `web/dist/` with SPA fallback routing to `/index.html`:

```caddyfile
handle {
	root * /srv/paynext-web/dist
	try_files {path} /index.html
	file_server
}
```

Note: This package is standalone alongside the repository's existing `client/` vanilla SPA and does not modify backend, Docker Compose, Caddy, or CI workflow files.

## Known Limitations

- Auth flows (`/signup`, `/login`), social sign-in buttons, and dashboard quick actions (`Send`, `Request`, `Scan/Pay`, `Add money`) are interactive UI previews not yet wired to the live backend API.
- The reference HTML files mentioned in the design brief (`PayNextLandingDesktop.html`, `PayNextMobileLanding.html`, `PayNextAuthSignUp.html`) were not present in the repo; the UI was built directly from the design specification and exact token palette.
- Positive transaction amounts and verification text use `--success-text` (`#047857`, 5.48:1 on white) instead of `--success` (`#10B981`, 2.54:1) to meet WCAG AA contrast; `#10B981` is retained for icons and indicators.
- Playwright/Chromium is not installed in this environment, so visual screenshots were not automatically captured here.
