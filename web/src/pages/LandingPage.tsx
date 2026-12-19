import { BrandLogo } from '../components/BrandLogo';
import { ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { Icon, type IconName } from '../components/Icon';
import { Layout } from '../components/Layout';
import { Pill } from '../components/Pill';
import { PricingSection } from '../components/PricingSection';
import { Reveal } from '../components/Reveal';
import { useDocumentMeta } from '../lib/useDocumentMeta';

const TRUST_ITEMS: { icon: IconName; label: string }[] = [
  { icon: 'building', label: 'Licensed payment rails' },
  { icon: 'lock', label: '256-bit encryption' },
  { icon: 'shield', label: 'Funds safeguarded' },
  { icon: 'activity', label: '24/7 fraud monitoring' },
];

const MERCHANTS = ['Roast & Co.', 'GreenMart', 'MetroBooks', 'CraftLab'] as const;

const SECURITY_PILLARS: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'lock',
    title: 'Encrypted end to end',
    description:
      'Every session, API request, and stored token is protected with TLS 1.3 and strong modern cryptography.',
  },
  {
    icon: 'shield',
    title: 'Ring-fenced customer funds',
    description:
      'Balances are backed 1:1 in safeguarded settlement accounts and reconciled continuously.',
  },
  {
    icon: 'activity',
    title: 'Real-time risk checks',
    description:
      'Automated anomaly detection, rate limits, and idempotent transfer ledger prevent duplicate or suspicious debits.',
  },
];

const TESTIMONIALS = [
  {
    initials: 'TR',
    name: 'Tahmid Rahman',
    role: 'Founder, Roast & Co.',
    quote:
      'Switching counter checkouts to payNEXT QR cut our reconciliation time from an hour every night to two minutes.',
    offset: '',
  },
  {
    initials: 'SA',
    name: 'Samira Ahmed',
    role: 'Product Designer',
    quote:
      'I split rent and dinner with friends without thinking about fees. Transfers land immediately and receipts are crystal clear.',
    offset: 'lg:translate-y-4',
  },
  {
    initials: 'FH',
    name: 'Farhan Hossain',
    role: 'Operations Lead, MetroBooks',
    quote:
      'The 0.5% merchant fee is straightforward. We always know what hits our account before the customer leaves the counter.',
    offset: 'lg:-translate-y-2',
  },
] as const;

const INSIGHT_BARS = [42, 68, 54, 92, 61, 75, 48] as const;

export function LandingPage() {
  useDocumentMeta({
    title: 'payNEXT — Move money without the friction',
    description:
      'Send money free, accept QR payments for 0.5%, and keep BDT and USD balances in one calm, transparent digital wallet.',
  });

  return (
    <Layout>
      {/* 2. Hero */}
      <section className="relative overflow-hidden bg-canvas pb-space-16 pt-space-12 sm:pt-space-16 lg:pb-space-24 lg:pt-space-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-[480px] w-[480px] rounded-pill bg-brand-tint/80 blur-3xl lg:h-[620px] lg:w-[620px]"
        />
        <div className="relative mx-auto grid max-w-7xl gap-space-12 px-space-4 sm:px-space-6 lg:grid-cols-12 lg:items-center lg:gap-space-8 lg:px-space-8">
          <div className="lg:col-span-6">
            <Pill variant="brand">
              <span className="h-1.5 w-1.5 rounded-pill bg-brand-primary" aria-hidden="true" />
              Built for everyday transfers &amp; QR pay
            </Pill>

            <h1 className="mt-space-5 text-display font-bold text-ink">
              Move money without the friction.
            </h1>

            <p className="mt-space-5 max-w-xl text-body-lg text-ink-secondary">
              Send money free, accept QR payments for 0.5%, and keep BDT and USD balances in one
              calm, transparent wallet.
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
              No monthly fee &middot; Takes under 2 minutes &middot; Protected with 256-bit TLS
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-md rounded-card border border-brand-border bg-brand-tint p-space-5 sm:p-space-8 lg:max-w-none">
              {/* Primary Balance Card */}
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
                  <span className="text-ink-secondary">USD pocket</span>
                  <span className="font-semibold tabular-nums text-ink">$410.25</span>
                </div>
              </Card>

              {/* Floating UI Fragments */}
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

      {/* 3. Trust Bar */}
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
              Trusted by local teams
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

      {/* 4. How It Works (Interactive Tabs) */}
      <HowItWorksSection />

      {/* 5. Feature Bento */}
      <section
        id="features"
        className="scroll-mt-20 border-t border-hairline bg-canvas py-space-20 lg:py-space-24"
      >
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-2xl">
            <Pill variant="brand">Product features</Pill>
            <h2 className="mt-space-4 text-h2-section font-bold text-ink">
              Everything you need to pay, get paid, and track every taka
            </h2>
          </div>

          <Reveal className="mt-space-10 grid gap-space-5 md:grid-cols-2 lg:grid-cols-6">
            {/* Large card: Instant transfers */}
            <Card
              interactive
              className="flex flex-col justify-between p-space-6 lg:col-span-4 lg:p-space-8"
            >
              <div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                  <Icon name="zap" size={22} />
                </span>
                <h3 className="mt-space-5 text-h3-card font-semibold text-ink">
                  Instant person-to-person transfers
                </h3>
                <p className="mt-space-2 max-w-lg text-body-sm text-ink-secondary">
                  Send to friends, family, or teammates using a phone number or wallet handle. Every
                  transfer uses an idempotent ledger so payments never double-post.
                </p>
              </div>
              <div className="mt-space-6 rounded-button border border-hairline bg-surface p-space-4">
                <div className="flex flex-wrap items-center justify-between gap-space-3 text-body-sm">
                  <span className="font-medium text-ink">Nadia Rahman &rarr; Karim Chowdhury</span>
                  <span className="font-semibold tabular-nums text-success-text">
                    Settled &middot; ৳0 fee
                  </span>
                </div>
              </div>
            </Card>

            {/* QR Pay */}
            <Card interactive className="flex flex-col justify-between p-space-6 lg:col-span-2">
              <div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                  <Icon name="qr" size={22} />
                </span>
                <h3 className="mt-space-5 text-h3-card font-semibold text-ink">QR Pay</h3>
                <p className="mt-space-2 text-body-sm text-ink-secondary">
                  Print a single counter code or display a dynamic amount right from your phone.
                </p>
              </div>
              <div className="mt-space-6 flex items-center justify-center rounded-button border border-brand-border bg-brand-tint py-space-5 text-brand-button">
                <Icon name="qr" size={44} />
              </div>
            </Card>

            {/* Multi-currency */}
            <Card interactive className="p-space-6 lg:col-span-2">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                <Icon name="globe" size={22} />
              </span>
              <h3 className="mt-space-5 text-h3-card font-semibold text-ink">
                Multi-currency wallet
              </h3>
              <p className="mt-space-2 text-body-sm text-ink-secondary">
                Hold BDT and USD side by side and switch display currencies in a single tap.
              </p>
              <div className="mt-space-5 flex gap-space-2">
                <Pill variant="neutral" className="tabular-nums">
                  BDT ৳48,250
                </Pill>
                <Pill variant="brand" className="tabular-nums">
                  USD $410.25
                </Pill>
              </div>
            </Card>

            {/* Merchant tools */}
            <Card interactive className="p-space-6 lg:col-span-2">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                <Icon name="store" size={22} />
              </span>
              <h3 className="mt-space-5 text-h3-card font-semibold text-ink">Merchant tools</h3>
              <p className="mt-space-2 text-body-sm text-ink-secondary">
                Flat 0.5% receive fee, instant settlement alerts, and clean daily exportable logs.
              </p>
              <div className="mt-space-5 rounded-button border border-hairline bg-surface px-space-3 py-space-2 text-caption tabular-nums text-ink-secondary">
                Today&rsquo;s payouts: <strong className="text-ink">৳14,820</strong>
              </div>
            </Card>

            {/* Spending insights */}
            <Card interactive className="p-space-6 lg:col-span-2">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                <Icon name="chart" size={22} />
              </span>
              <h3 className="mt-space-5 text-h3-card font-semibold text-ink">Spending insights</h3>
              <p className="mt-space-2 text-body-sm text-ink-secondary">
                Weekly summaries show where money goes without clutter or guesswork.
              </p>
              <div
                aria-hidden="true"
                className="mt-space-5 flex h-12 items-end gap-1.5 rounded-button bg-surface px-space-3 py-space-2"
              >
                {INSIGHT_BARS.map((height, i) => (
                  <span
                    key={i}
                    style={{ height: `${height}%` }}
                    className={`flex-1 rounded-sm ${
                      i === 3 ? 'bg-brand-button' : 'bg-brand-primary/60'
                    }`}
                  />
                ))}
              </div>
            </Card>
          </Reveal>
        </div>
      </section>

      {/* 6. Security & Trust (calm, no gradients/animation) */}
      <section
        id="security"
        className="scroll-mt-20 border-t border-hairline bg-surface py-space-20 lg:py-space-24"
      >
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-2xl">
            <Pill variant="neutral">Security &amp; trust</Pill>
            <h2 className="mt-space-4 text-h2-section font-bold text-ink">
              Quiet, rigorous protection behind every balance
            </h2>
            <p className="mt-space-3 text-body-lg text-ink-secondary">
              Security should not rely on loud badges. Here is how payNEXT protects accounts and
              transactions around the clock.
            </p>
          </div>

          <div className="mt-space-10 grid gap-space-6 md:grid-cols-3">
            {SECURITY_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-card border border-hairline bg-canvas p-space-6"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                  <Icon name={pillar.icon} size={20} />
                </span>
                <h3 className="mt-space-5 text-h3-card font-semibold text-ink">{pillar.title}</h3>
                <p className="mt-space-2 text-body-sm text-ink-secondary">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Pricing & Interactive Fee Calculator */}
      <PricingSection />

      {/* 8. Social Proof */}
      <section className="border-t border-hairline bg-canvas py-space-20 lg:py-space-24">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-2xl">
            <Pill variant="brand">Customer stories</Pill>
            <h2 className="mt-space-4 text-h2-section font-bold text-ink">
              Clearer money for individuals and neighborhood shops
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

      {/* 9. Final CTA Band (Dark #0B1220) */}
      <section className="bg-dark-surface py-space-20 text-dark-on-surface lg:py-space-24">
        <div className="mx-auto max-w-4xl px-space-4 text-center sm:px-space-6 lg:px-space-8">
          <div className="flex justify-center">
            <BrandLogo variant="dark" size="lg" />
          </div>
          <h2 className="mt-space-6 text-h2-section font-bold text-dark-on-surface">
            Ready to move money with zero guesswork?
          </h2>
          <p className="mx-auto mt-space-4 max-w-xl text-body-lg text-dark-on-surface-variant">
            Create your free payNEXT wallet in two minutes and send your first transfer with ৳0 fee.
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
            No credit card required &middot; Free to send &middot; 0.5% merchant receive fee
          </p>
        </div>
      </section>
    </Layout>
  );
}
