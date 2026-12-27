import { Card } from './Card';
import { Icon } from './Icon';
import { Pill } from './Pill';
import { Reveal } from './Reveal';

const INSIGHT_BARS = [42, 68, 54, 92, 61, 75, 48] as const;

export function FeatureBentoSection() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-t border-hairline bg-canvas py-space-16 lg:py-space-20"
    >
      <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
        <div className="max-w-2xl">
          <h2 className="text-h2-section font-bold text-ink">
            Core wallet, transfer, and merchant capabilities
          </h2>
          <p className="mt-space-3 text-body-lg text-ink-secondary">
            Send to contacts, accept QR payments, hold BDT and USD, and track every transaction from
            one account.
          </p>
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
                Print a counter code or display a dynamic amount from your phone for fast checkout.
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
              Hold BDT and USD balances side by side and switch display currencies in one tap.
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
              Flat 0.5% receive fee, instant settlement alerts, and exportable daily transaction
              logs.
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
              Weekly totals and category summaries show where money goes over time.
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
  );
}
