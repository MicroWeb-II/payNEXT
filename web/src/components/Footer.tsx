import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

const PRODUCT_LINKS = [
  { label: 'Wallet', to: '/#features' },
  { label: 'QR Pay', to: '/#features' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'Security', to: '/#security' },
] as const;

const RESOURCE_LINKS = [
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'Dashboard demo', to: '/dashboard' },
  { label: 'Open a wallet', to: '/signup' },
  { label: 'Log in', to: '/login' },
] as const;

const LEGAL_LINKS = [
  { label: 'Terms', to: '/terms' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Licenses', to: '/licenses' },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-hairline bg-surface">
      <div className="mx-auto max-w-7xl px-space-4 py-space-16 sm:px-space-6 lg:px-space-8">
        <div className="grid gap-space-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" aria-label="payNEXT home" className="inline-flex rounded-button">
              <BrandLogo size="md" />
            </Link>
            <p className="mt-space-4 max-w-xs text-body-sm text-ink-secondary">
              Fast, transparent digital wallet infrastructure for everyday transfers, QR payments,
              and modern merchants.
            </p>
          </div>

          <div>
            <h2 className="text-body-sm font-semibold text-ink">Product</h2>
            <ul className="mt-space-4 space-y-space-3">
              {PRODUCT_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="rounded text-body-sm text-ink-secondary transition-colors duration-fast hover:text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-body-sm font-semibold text-ink">Explore</h2>
            <ul className="mt-space-4 space-y-space-3">
              {RESOURCE_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="rounded text-body-sm text-ink-secondary transition-colors duration-fast hover:text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-body-sm font-semibold text-ink">Legal</h2>
            <ul className="mt-space-4 space-y-space-3">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="rounded text-body-sm text-ink-secondary transition-colors duration-fast hover:text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-space-12 flex flex-col gap-space-4 border-t border-hairline pt-space-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-caption text-ink-muted">
            &copy; {new Date().getFullYear()} payNEXT Technologies. All rights reserved.
          </p>
          <p className="text-caption text-ink-muted">
            Regulated digital wallet demo &middot; Free to send, 0.5% to receive.
          </p>
        </div>
      </div>
    </footer>
  );
}
