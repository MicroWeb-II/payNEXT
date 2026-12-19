import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Icon, type IconName } from '../components/Icon';
import { Layout } from '../components/Layout';
import { Pill } from '../components/Pill';
import { Reveal } from '../components/Reveal';
import { useDocumentMeta } from '../lib/useDocumentMeta';

const TRUST_ITEMS: { icon: IconName; label: string }[] = [
  { icon: 'building', label: 'Licensed payment rails' },
  { icon: 'lock', label: '256-bit encryption' },
  { icon: 'shield', label: 'Funds safeguarded' },
  { icon: 'activity', label: '24/7 fraud monitoring' },
];

const MERCHANTS = ['Roast & Co.', 'GreenMart', 'MetroBooks', 'CraftLab'] as const;

const OVERVIEW_CARDS: {
  icon: IconName;
  title: string;
  description: string;
  cta: string;
  to: string;
}[] = [
  {
    icon: 'wallet',
    title: 'Product',
    description:
      'Instant person-to-person transfers, QR checkout, BDT and USD balances, and daily merchant payouts.',
    cta: 'Explore product',
    to: '/product',
  },
  {
    icon: 'chart',
    title: 'Pricing',
    description:
      'Free to send between personal wallets. Flat 0.5% merchant receive fee. No monthly account charge.',
    cta: 'View pricing & calculator',
    to: '/pricing',
  },
  {
    icon: 'shield',
    title: 'Security',
    description:
      'Licensed payment rails, safeguarded customer balances, 256-bit encryption, and 24/7 fraud monitoring.',
    cta: 'See how funds are protected',
    to: '/security',
  },
];

const TESTIMONIALS = [
  {
    initials: 'TR',
    name: 'Tahmid Rahman',
    role: 'Founder, Roast & Co.',
    quote:
      'Moving counter checkouts to payNEXT QR cut nightly reconciliation from an hour to two minutes.',
    offset: '',
  },
  {
    initials: 'SA',
    name: 'Samira Ahmed',
    role: 'Product Designer',
    quote:
      'I split rent and dinner with friends without tracking transfer fees. Payments land immediately with a clear receipt.',
    offset: 'lg:translate-y-4',
  },
  {
    initials: 'FH',
    name: 'Farhan Hossain',
    role: 'Operations Lead, MetroBooks',
    quote:
      'The 0.5% merchant fee is predictable. We know the exact payout before the customer leaves the counter.',
    offset: 'lg:-translate-y-2',
  },
] as const;

export function LandingPage() {
  useDocumentMeta({
    title: 'payNEXT — The next-generation digital wallet',
    description:
      'payNEXT is a next-generation digital wallet platform for sending, receiving, holding, and spending money securely.',
  });

  return (
    <Layout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-canvas pb-space-16 pt-space-12 sm:pt-space-16 lg:pb-space-24 lg:pt-space-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-[480px] w-[480px] rounded-pill bg-brand-tint/80 blur-3xl lg:h-[620px] lg:w-[620px]"
        />
        <div className="relative mx-auto grid max-w-7xl gap-space-12 px-space-4 sm:px-space-6 lg:grid-cols-12 lg:items-center lg:gap-space-8 lg:px-space-8">
          <div className="lg:col-span-6">
            <h1 className="text-display font-bold text-ink">
              The next-generation digital wallet.
            </h1>

            <p className="mt-space-5 max-w-xl text-body-lg text-ink-secondary">
              payNEXT is a digital wallet platform for sending, receiving, holding, and spending
              money securely. Send to contacts, pay via QR, hold BDT and USD, and keep funds
              safeguarded with upfront fees.
            </p>

            <div className="mt-space-8 flex flex-col gap-space-3 sm:flex-row sm:items-center">
              <ButtonLink to="/signup" variant="primary" size="lg">
                Open a free wallet
                <Icon
                  name="arrow-right"
                  size={18}
                  className="transition-transform duration-fast group-hover:translate-x-0.5"
                />
              </ButtonLink>
              <ButtonLink to="/dashboard" variant="secondary" size="lg">
                Explore dashboard demo
              </ButtonLink>
            </div>

            <p className="mt-space-4 text-caption text-ink-muted">
              Free to send &middot; 0.5% merchant receive fee &middot; No monthly charge
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-md rounded-card border border-brand-border bg-brand-tint p-space-5 sm:p-space-8 lg:max-w-none">
              <Card className="p-space-6 shadow-float">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-caption font-medium text-ink-muted">Available balance</p>
                    <p className="mt-1 text-h1-auth font-bold tabular-nums text-ink">৳48,250.00</p>
                  </div>
                  <Pill variant="success">
                    <Icon name="check" size={14} className="text-success" />
                    Verified
                  </Pill>
                </div>

                <div className="mt-space-5 flex items-center justify-between border-t border-hairline pt-space-4 text-body-sm">
                  <span className="text-ink-secondary">USD balance</span>
                  <span className="font-semibold tabular-nums text-ink">$410.25</span>
                </div>
              </Card>

              <div className="mt-space-4 grid gap-space-4 sm:grid-cols-2">
                <Card className="flex items-center gap-space-3 p-space-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface text-success">
                    <Icon name="arrow-down-left" size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-body-sm font-semibold text-ink">
                      Received from Arif
                    </p>
                    <p className="text-caption tabular-nums text-success-text">
                      +৳2,400.00 &middot; Now
                    </p>
                  </div>
                </Card>

                <Card className="flex items-center gap-space-3 p-space-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-brand-tint text-brand-primary">
                    <Icon name="qr" size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-body-sm font-semibold text-ink">QR Checkout</p>
                    <p className="text-caption tabular-nums text-ink-secondary">
                      Roast &amp; Co. &middot; ৳350
                    </p>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Bar */}
      <section aria-label="Trust and safeguards" className="border-y border-hairline bg-surface">
        <div className="mx-auto max-w-7xl px-space-4 py-space-8 sm:px-space-6 lg:px-space-8">
          <div className="grid gap-space-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_ITEMS.map((item) => (
              <div key={item.label} className="flex items-center gap-space-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button border border-hairline bg-canvas text-brand-primary">
                  <Icon name={item.icon} size={18} />
                </span>
                <span className="text-body-sm font-medium text-ink">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="mt-space-6 flex flex-wrap items-center gap-x-space-8 gap-y-space-3 border-t border-hairline pt-space-6">
            <span className="text-caption font-medium uppercase tracking-wider text-ink-muted">
              Used by local merchants
            </span>
            {MERCHANTS.map((name) => (
              <span
                key={name}
                className="text-body-sm font-semibold tracking-tight text-ink-secondary"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Concise Platform Overview */}
      <section className="bg-canvas py-space-20 lg:py-space-24">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-2xl">
            <h2 className="text-h2-section font-bold text-ink">
              One platform for personal and merchant payments
            </h2>
            <p className="mt-space-3 text-body-lg text-ink-secondary">
              Explore wallet features, fee calculation, and account protections across dedicated
              pages.
            </p>
          </div>

          <div className="mt-space-10 grid gap-space-6 md:grid-cols-3">
            {OVERVIEW_CARDS.map((card) => (
              <Card
                key={card.title}
                interactive
                className="flex flex-col justify-between p-space-6"
              >
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                    <Icon name={card.icon} size={22} />
                  </span>
                  <h3 className="mt-space-5 text-h3-card font-semibold text-ink">{card.title}</h3>
                  <p className="mt-space-2 text-body-sm text-ink-secondary">{card.description}</p>
                </div>
                <Link
                  to={card.to}
                  className="mt-space-6 inline-flex items-center gap-1.5 text-body-sm font-semibold text-brand-button hover:text-brand-hover"
                >
                  {card.cta}
                  <Icon name="arrow-right" size={16} />
                </Link>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="border-t border-hairline bg-surface py-space-20 lg:py-space-24">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-2xl">
            <h2 className="text-h2-section font-bold text-ink">
              Used daily by individuals and local businesses
            </h2>
          </div>

          <Reveal className="mt-space-10 grid gap-space-6 lg:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <Card
                key={item.name}
                className={`flex flex-col justify-between p-space-6 ${item.offset}`}
              >
                <blockquote className="text-body-sm leading-relaxed text-ink">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <div className="mt-space-6 flex items-center gap-space-3 border-t border-hairline pt-space-4">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-brand-tint text-body-sm font-semibold text-brand-button"
                  >
                    {item.initials}
                  </span>
                  <div>
                    <p className="text-body-sm font-semibold text-ink">{item.name}</p>
                    <p className="text-caption text-ink-muted">{item.role}</p>
                  </div>
                </div>
              </Card>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Final CTA Band (Dark #0B1220) */}
      <section className="bg-dark-surface py-space-20 text-dark-on-surface lg:py-space-24">
        <div className="mx-auto max-w-4xl px-space-4 text-center sm:px-space-6 lg:px-space-8">
          <div className="flex justify-center">
            <BrandLogo variant="dark" size="lg" />
          </div>
          <h2 className="mt-space-6 text-h2-section font-bold text-dark-on-surface">
            Start using payNEXT today.
          </h2>
          <p className="mx-auto mt-space-4 max-w-xl text-body-lg text-dark-on-surface-variant">
            Create a free wallet, verify in minutes, and send person-to-person transfers at ৳0 fee.
          </p>
          <div className="mt-space-8 flex justify-center">
            <ButtonLink to="/signup" variant="dark-primary" size="lg">
              Open a free wallet
              <Icon
                name="arrow-right"
                size={18}
                className="transition-transform duration-fast group-hover:translate-x-0.5"
              />
            </ButtonLink>
          </div>
          <p className="mt-space-4 text-caption text-dark-on-surface-variant">
            No monthly fee &middot; Free to send &middot; 0.5% merchant receive fee
          </p>
        </div>
      </section>
    </Layout>
  );
}
