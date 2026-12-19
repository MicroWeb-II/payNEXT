import { useState } from 'react';
import {
  FEE_SLIDER_DEFAULT,
  FEE_SLIDER_MAX,
  FEE_SLIDER_MIN,
  FEE_SLIDER_STEP,
  calculateFees,
  formatBdt,
} from '../lib/fees';
import { ButtonLink } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Pill } from './Pill';

const INCLUDED = [
  'Instant person-to-person transfers',
  'Personal & merchant QR codes',
  'BDT and USD wallet balances',
  'Downloadable monthly receipts',
  '24/7 automated fraud monitoring',
] as const;

export function PricingSection() {
  const [amount, setAmount] = useState(FEE_SLIDER_DEFAULT);
  const breakdown = calculateFees(amount);

  return (
    <section
      id="pricing"
      className="scroll-mt-20 border-t border-hairline bg-surface py-space-20 lg:py-space-24"
    >
      <div className="mx-auto max-w-4xl px-space-4 sm:px-space-6 lg:px-space-8">
        <div className="text-center">
          <Pill variant="brand">Transparent pricing</Pill>
          <h2 className="mt-space-4 text-h2-section font-bold text-ink">
            Free to send. 0.5% to receive. No monthly fee.
          </h2>
          <p className="mx-auto mt-space-3 max-w-2xl text-body-lg text-ink-secondary">
            Slide to see the exact amount received on personal transfers and merchant checkouts.
          </p>
        </div>

        <Card className="mt-space-10 p-space-6 sm:p-space-10">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-space-3">
              <label htmlFor="fee-slider" className="text-body-sm font-semibold text-ink">
                Transfer amount (BDT)
              </label>
              <span className="text-h2-section font-bold tabular-nums text-ink">
                {formatBdt(breakdown.amount)}
              </span>
            </div>

            <input
              id="fee-slider"
              type="range"
              min={FEE_SLIDER_MIN}
              max={FEE_SLIDER_MAX}
              step={FEE_SLIDER_STEP}
              value={amount}
              aria-valuetext={`${formatBdt(breakdown.amount)} transfer amount`}
              onChange={(event) => setAmount(Number(event.target.value))}
              className="mt-space-4 h-2 w-full cursor-pointer appearance-none rounded-pill bg-brand-tint accent-brand-button"
            />

            <div className="mt-space-2 flex justify-between text-caption tabular-nums text-ink-muted">
              <span>{formatBdt(FEE_SLIDER_MIN)}</span>
              <span>{formatBdt(FEE_SLIDER_MAX)}</span>
            </div>
          </div>

          <div
            aria-live="polite"
            aria-atomic="true"
            className="mt-space-8 grid gap-space-4 sm:grid-cols-2"
          >
            <div className="rounded-button border border-hairline bg-surface p-space-5">
              <div className="flex items-center justify-between">
                <p className="text-body-sm font-semibold text-ink">Personal receive</p>
                <Pill variant="success">৳0 fee</Pill>
              </div>
              <p
                data-testid="personal-receive"
                className="mt-space-3 text-h1-auth font-bold tabular-nums text-success-text"
              >
                {formatBdt(breakdown.personalReceive)}
              </p>
              <p className="mt-space-1 text-caption tabular-nums text-ink-secondary">
                Fee: {formatBdt(breakdown.personalFee)} &middot; Full amount arrives instantly
              </p>
            </div>

            <div className="rounded-button border border-brand-border bg-brand-tint p-space-5">
              <div className="flex items-center justify-between">
                <p className="text-body-sm font-semibold text-ink">Merchant receive</p>
                <Pill variant="brand">0.5% fee</Pill>
              </div>
              <p
                data-testid="merchant-receive"
                className="mt-space-3 text-h1-auth font-bold tabular-nums text-ink"
              >
                {formatBdt(breakdown.merchantReceive)}
              </p>
              <p
                data-testid="merchant-fee"
                className="mt-space-1 text-caption tabular-nums text-ink-secondary"
              >
                Fee: {formatBdt(breakdown.merchantFee)} &middot; 99.5% settled automatically
              </p>
            </div>
          </div>

          <div className="mt-space-8 border-t border-hairline pt-space-6">
            <ul className="grid gap-space-3 sm:grid-cols-2">
              {INCLUDED.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-space-2 text-body-sm text-ink-secondary"
                >
                  <Icon name="check-circle" size={18} className="shrink-0 text-success" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-space-8 flex flex-col items-start justify-between gap-space-4 sm:flex-row sm:items-center">
              <p className="text-caption text-ink-muted">
                No setup fees, no minimum balance, cancel anytime.
              </p>
              <ButtonLink to="/signup" variant="primary" size="lg">
                Open a free wallet
                <Icon
                  name="arrow-right"
                  size={18}
                  className="transition-transform duration-fast group-hover:translate-x-0.5"
                />
              </ButtonLink>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
