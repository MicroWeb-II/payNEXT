import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { Card } from './Card';
import { Icon } from './Icon';
import { Pill } from './Pill';

const TICKER_ITEMS = [
  { name: 'Received from Nadia', amount: '+৳2,500.00', time: 'Just now', positive: true },
  { name: 'QR Pay · Roast & Co.', amount: '-৳350.00', time: '4m ago', positive: false },
  { name: 'Received from Karim', amount: '+৳1,200.00', time: '18m ago', positive: true },
  { name: 'GreenMart Grocery', amount: '-৳1,840.00', time: '1h ago', positive: false },
  { name: 'Client Payout · Studio', amount: '+৳12,000.00', time: '3h ago', positive: true },
] as const;

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen bg-canvas text-ink lg:grid-cols-12">
      {/* Left column: Form on white */}
      <div className="flex flex-col px-space-4 py-space-6 sm:px-space-8 lg:col-span-6 lg:px-space-12 xl:px-space-16">
        <header className="flex items-center justify-between">
          <Link to="/" aria-label="payNEXT home" className="rounded-button">
            <BrandLogo size="md" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-button px-space-2 py-1 text-body-sm font-medium text-ink-secondary hover:text-ink"
          >
            <Icon name="arrow-left" size={16} />
            Back home
          </Link>
        </header>

        <main id="main-content" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-space-10">
          {children}
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-space-2 text-caption text-ink-muted">
          <span>&copy; {new Date().getFullYear()} payNEXT</span>
          <div className="flex gap-space-4">
            <Link to="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-ink">
              Privacy
            </Link>
          </div>
        </footer>
      </div>

      {/* Right column: #EEF2FF panel with balance card and seamless looping ticker */}
      <aside
        aria-label="Live activity preview"
        className="relative hidden flex-col justify-between overflow-hidden border-l border-brand-border bg-brand-tint p-space-10 lg:col-span-6 lg:flex xl:p-space-16"
      >
        <div className="max-w-md">
          <Pill variant="brand">payNEXT live ledger</Pill>
          <h2 className="mt-space-4 text-h2-section font-bold text-ink">
            Instant clarity on every taka that moves.
          </h2>
          <p className="mt-space-3 text-body-sm text-ink-secondary">
            Zero monthly fees, transparent 0.5% merchant pricing, and receipts that settle in
            seconds.
          </p>
        </div>

        <div className="mt-space-8 space-y-space-6">
          <Card className="p-space-6 shadow-float">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-caption font-medium text-ink-muted">Available balance</p>
                <p className="mt-1 text-h1-auth font-bold tabular-nums text-ink">৳48,250.00</p>
              </div>
              <Pill variant="success">
                <Icon name="check" size={14} className="text-success" />
                Protected
              </Pill>
            </div>
          </Card>

          <div
            className="relative h-64 overflow-hidden rounded-card border border-brand-border bg-canvas/80 p-space-3"
            aria-hidden="true"
          >
            <div className="animate-ticker space-y-space-3">
              {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between rounded-button border border-hairline bg-canvas px-space-4 py-space-3"
                >
                  <div className="flex items-center gap-space-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-pill ${
                        item.positive
                          ? 'bg-surface text-success'
                          : 'bg-brand-tint text-brand-primary'
                      }`}
                    >
                      <Icon
                        name={item.positive ? 'arrow-down-left' : 'arrow-up-right'}
                        size={16}
                      />
                    </span>
                    <div>
                      <p className="text-body-sm font-medium text-ink">{item.name}</p>
                      <p className="text-caption text-ink-muted">{item.time}</p>
                    </div>
                  </div>
                  <span
                    className={`text-body-sm font-semibold tabular-nums ${
                      item.positive ? 'text-success-text' : 'text-ink'
                    }`}
                  >
                    {item.amount}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
