import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Footer } from '../components/Footer';
import { Icon, type IconName } from '../components/Icon';
import { Pill } from '../components/Pill';
import { formatBdt, formatUsd } from '../lib/fees';
import { useDocumentMeta } from '../lib/useDocumentMeta';

type Currency = 'BDT' | 'USD';
type ActivityFilter = 'all' | 'sent' | 'received';

interface Transaction {
  id: string;
  name: string;
  subtitle: string;
  time: string;
  amountBdt: number;
  direction: 'sent' | 'received';
  status: 'Completed' | 'Settled';
}

const BDT_TO_USD_RATE = 1 / 119.5;
const BASE_BALANCE_BDT = 48_250;

const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-1',
    name: 'Nadia Rahman',
    subtitle: 'Personal transfer',
    time: '12m ago',
    amountBdt: 2_400,
    direction: 'received',
    status: 'Completed',
  },
  {
    id: 'tx-2',
    name: 'Roast & Co.',
    subtitle: 'QR checkout',
    time: '2h ago',
    amountBdt: 350,
    direction: 'sent',
    status: 'Completed',
  },
  {
    id: 'tx-3',
    name: 'MetroBooks',
    subtitle: 'Online order',
    time: 'Yesterday',
    amountBdt: 1_280,
    direction: 'sent',
    status: 'Completed',
  },
  {
    id: 'tx-4',
    name: 'Studio Payout',
    subtitle: 'Merchant settlement',
    time: '2d ago',
    amountBdt: 12_000,
    direction: 'received',
    status: 'Settled',
  },
  {
    id: 'tx-5',
    name: 'GreenMart',
    subtitle: 'QR checkout',
    time: '3d ago',
    amountBdt: 1_840,
    direction: 'sent',
    status: 'Completed',
  },
];

const WEEKLY_SPEND = [
  { day: 'Mon', amountBdt: 640 },
  { day: 'Tue', amountBdt: 1_120 },
  { day: 'Wed', amountBdt: 480 },
  { day: 'Thu', amountBdt: 1_840, peak: true },
  { day: 'Fri', amountBdt: 960 },
  { day: 'Sat', amountBdt: 730 },
  { day: 'Sun', amountBdt: 420 },
] as const;

const MAX_WEEKLY = Math.max(...WEEKLY_SPEND.map((d) => d.amountBdt));

const QUICK_ACTIONS: { id: string; label: string; icon: IconName; message: string }[] = [
  {
    id: 'send',
    label: 'Send',
    icon: 'send',
    message: 'Send flow is a UI preview — connect to the payNEXT API to transfer funds.',
  },
  {
    id: 'request',
    label: 'Request',
    icon: 'request',
    message: 'Payment request link preview ready to share.',
  },
  {
    id: 'scan',
    label: 'Scan/Pay',
    icon: 'scan',
    message: 'QR scanner preview — camera access is disabled in demo mode.',
  },
];

export function DashboardPage() {
  useDocumentMeta({
    title: 'Dashboard — payNEXT',
    description:
      'View your wallet balance, quick actions, recent activity, and weekly spending insights.',
  });

  const [currency, setCurrency] = useState<Currency>('BDT');
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [showEmptyDemo, setShowEmptyDemo] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const displayMoney = (amountBdt: number) =>
    currency === 'BDT'
      ? formatBdt(amountBdt, { alwaysShowDecimals: true })
      : formatUsd(amountBdt * BDT_TO_USD_RATE);

  const visibleTransactions = showEmptyDemo
    ? []
    : INITIAL_TRANSACTIONS.filter((tx) => (filter === 'all' ? true : tx.direction === filter));

  const weeklyTotalBdt = WEEKLY_SPEND.reduce((sum, item) => sum + item.amountBdt, 0);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-space-4 px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="flex items-center gap-space-4">
            <Link to="/" aria-label="payNEXT home" className="rounded-button">
              <BrandLogo size="sm" />
            </Link>
            <div className="hidden h-5 w-px bg-hairline sm:block" aria-hidden="true" />
            <p className="hidden text-body-sm font-medium text-ink-secondary sm:block">
              Good evening, <span className="text-ink">Nadia</span>
            </p>
          </div>

          <div className="flex items-center gap-space-2 sm:gap-space-3">
            <button
              type="button"
              onClick={() => setActionNotice('You have no unread security alerts.')}
              aria-label="Notifications"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-button border border-hairline bg-canvas text-ink-secondary hover:bg-surface hover:text-ink"
            >
              <Icon name="bell" size={18} />
              <span
                aria-hidden="true"
                className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-pill bg-brand-primary"
              />
            </button>

            <div className="inline-flex items-center gap-space-2 rounded-pill border border-hairline bg-canvas py-1 pl-1 pr-space-3">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-pill bg-brand-tint text-caption font-semibold text-brand-button"
              >
                NR
              </span>
              <span className="hidden text-body-sm font-medium text-ink sm:inline">Nadia R.</span>
            </div>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-space-4 py-space-8 sm:px-space-6 lg:px-space-8"
      >
        <div className="mb-space-6 flex flex-wrap items-center justify-between gap-space-3">
          <div>
            <h1 className="text-h1-auth font-bold text-ink">Wallet overview</h1>
            <p className="mt-1 text-body-sm text-ink-secondary">
              Personal account &middot;{' '}
              <Link to="/#pricing" className="font-medium text-brand-button hover:text-brand-hover">
                View transparent pricing
              </Link>
            </p>
          </div>
          <Pill variant="success">
            <Icon name="check" size={14} className="text-success" />
            Verified wallet
          </Pill>
        </div>

        <div className="grid gap-space-6 lg:grid-cols-12">
          {/* Left main column */}
          <div className="space-y-space-6 lg:col-span-8">
            {/* Balance hero card */}
            <Card className="p-space-6 sm:p-space-8">
              <div className="flex flex-wrap items-start justify-between gap-space-4">
                <div>
                  <p className="text-body-sm font-medium text-ink-secondary">Available balance</p>
                  <p
                    data-testid="dashboard-balance"
                    className="mt-space-2 text-display font-bold tabular-nums text-ink"
                  >
                    {displayMoney(BASE_BALANCE_BDT)}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Display currency"
                  className="inline-flex rounded-pill border border-hairline bg-surface p-1"
                >
                  {(['BDT', 'USD'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={currency === code}
                      onClick={() => setCurrency(code)}
                      className={`rounded-pill px-space-3 py-1 text-caption font-semibold transition-colors duration-fast ${
                        currency === code
                          ? 'bg-brand-button text-canvas'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-space-6 flex flex-wrap items-center justify-between gap-space-4 border-t border-hairline pt-space-6">
                <div className="flex flex-wrap items-center gap-space-5 sm:gap-space-8">
                  {QUICK_ACTIONS.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => setActionNotice(action.message)}
                      className="group flex flex-col items-center gap-space-2 rounded-button focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-button"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-brand-tint text-brand-primary transition-colors duration-fast group-hover:bg-brand-button group-hover:text-canvas">
                        <Icon name={action.icon} size={20} />
                      </span>
                      <span className="text-caption font-semibold text-ink">{action.label}</span>
                    </button>
                  ))}
                </div>

                <Button
                  variant="primary"
                  onClick={() =>
                    setActionNotice('Add money preview — select a bank account or card to top up.')
                  }
                >
                  <Icon name="plus" size={16} />
                  Add money
                </Button>
              </div>

              {actionNotice && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-space-5 rounded-button border border-brand-border bg-brand-tint px-space-4 py-space-3 text-body-sm text-ink"
                >
                  {actionNotice}
                </p>
              )}
            </Card>

            {/* Recent activity */}
            <Card className="p-space-6">
              <div className="flex flex-wrap items-center justify-between gap-space-4">
                <h2 className="text-h3-card font-semibold text-ink">Recent activity</h2>
                <div className="flex flex-wrap items-center gap-space-2">
                  <div
                    role="group"
                    aria-label="Filter transactions"
                    className="inline-flex gap-space-2"
                  >
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'sent', label: 'Sent' },
                        { id: 'received', label: 'Received' },
                      ] as const
                    ).map((chip) => {
                      const active = filter === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setFilter(chip.id);
                            setShowEmptyDemo(false);
                          }}
                          className={`rounded-pill px-space-3 py-1 text-caption font-semibold transition-colors duration-fast ${
                            active
                              ? 'bg-brand-button text-canvas'
                              : 'border border-hairline bg-surface text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEmptyDemo((prev) => !prev)}
                    className="rounded text-caption font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                  >
                    {showEmptyDemo ? 'Show sample' : 'Empty view'}
                  </button>
                </div>
              </div>

              {visibleTransactions.length === 0 ? (
                <div className="mt-space-6 rounded-button border border-dashed border-hairline bg-surface px-space-6 py-space-12 text-center">
                  <p className="text-body-sm font-medium text-ink">
                    No transactions match this filter yet.
                  </p>
                  <div className="mt-space-4">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setShowEmptyDemo(false);
                        setActionNotice('Add money to get started.');
                      }}
                    >
                      Add money to get started
                    </Button>
                  </div>
                </div>
              ) : (
                <ul className="mt-space-5 divide-y divide-hairline">
                  {visibleTransactions.map((tx, index) => {
                    const isPositive = tx.direction === 'received';
                    return (
                      <li
                        key={`${filter}-${tx.id}`}
                        style={{ animationDelay: `${index * 40}ms` }}
                        className="animate-row-in flex items-center justify-between gap-space-4 py-space-4"
                      >
                        <div className="flex min-w-0 items-center gap-space-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-pill ${
                              isPositive
                                ? 'bg-surface text-success'
                                : 'bg-brand-tint text-brand-primary'
                            }`}
                          >
                            <Icon
                              name={isPositive ? 'arrow-down-left' : 'arrow-up-right'}
                              size={18}
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-body-sm font-semibold text-ink">
                              {tx.name}
                            </p>
                            <p className="truncate text-caption text-ink-muted">
                              {tx.subtitle} &middot; {tx.time}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className={`text-body-sm font-semibold tabular-nums ${
                              isPositive ? 'text-success-text' : 'text-ink'
                            }`}
                          >
                            {isPositive ? '+' : '-'}
                            {displayMoney(tx.amountBdt)}
                          </span>
                          <Pill variant={isPositive ? 'success' : 'neutral'}>{tx.status}</Pill>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          {/* Right column: Spending insight */}
          <div className="space-y-space-6 lg:col-span-4">
            <Card className="p-space-6">
              <div className="flex items-center justify-between">
                <h2 className="text-h3-card font-semibold text-ink">Spending insight</h2>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                  <Icon name="chart" size={18} />
                </span>
              </div>

              <p className="mt-space-4 text-h1-auth font-bold tabular-nums text-ink">
                {displayMoney(weeklyTotalBdt)}
              </p>
              <p className="mt-1 text-caption text-ink-muted">Total spent this week</p>

              <div
                role="img"
                aria-label="Weekly spending bar chart peaking on Thursday"
                className="mt-space-6 flex h-40 items-end gap-space-2 border-b border-hairline pb-space-3"
              >
                {WEEKLY_SPEND.map((item) => {
                  const pct = Math.max(12, Math.round((item.amountBdt / MAX_WEEKLY) * 100));
                  const isPeak = 'peak' in item && item.peak;
                  return (
                    <div key={item.day} className="flex flex-1 flex-col items-center gap-space-2">
                      <div className="flex h-28 w-full items-end">
                        <span
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-t-md transition-all duration-base ease-standard ${
                            isPeak ? 'bg-brand-button' : 'bg-brand-primary/65'
                          }`}
                        />
                      </div>
                      <span
                        className={`text-caption ${
                          isPeak ? 'font-semibold text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {item.day}
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className="mt-space-4 text-body-sm text-ink-secondary">
                Thursday was your highest spend day at{' '}
                <strong className="tabular-nums text-ink">{displayMoney(1_840)}</strong>, mostly
                from groceries.
              </p>
            </Card>

            <Card variant="tint" className="p-space-6">
              <p className="text-body-sm font-semibold text-ink">Send free, always</p>
              <p className="mt-space-2 text-body-sm text-ink-secondary">
                Person-to-person transfers inside payNEXT have a ৳0 fee with instant receipts.
              </p>
              <Link
                to="/#pricing"
                className="mt-space-4 inline-flex items-center gap-1.5 text-body-sm font-semibold text-brand-button hover:text-brand-hover"
              >
                Try the fee calculator
                <Icon name="arrow-right" size={16} />
              </Link>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
