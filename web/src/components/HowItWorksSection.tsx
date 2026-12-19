import { type KeyboardEvent, useRef, useState } from 'react';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Pill } from './Pill';

interface StepItem {
  id: string;
  number: string;
  label: string;
  title: string;
  description: string;
  icon: IconName;
  previewTitle: string;
  previewRows: { label: string; value: string; positive?: boolean }[];
  previewStatus: string;
}

const STEPS: StepItem[] = [
  {
    id: 'create',
    number: '01',
    label: 'Open your wallet',
    title: 'Verify once, ready in two minutes',
    description:
      'Enter your phone or email, confirm a 6-digit code, and get an instant BDT and USD wallet with zero paperwork or monthly fees.',
    icon: 'wallet',
    previewTitle: 'Wallet setup',
    previewRows: [
      { label: 'Phone verified', value: 'Done', positive: true },
      { label: 'Account tier', value: 'Personal' },
      { label: 'Monthly fee', value: '৳0' },
    ],
    previewStatus: 'Active immediately',
  },
  {
    id: 'fund',
    number: '02',
    label: 'Add money or scan',
    title: 'Top up from bank, card, or QR',
    description:
      'Move money in from your bank account, receive funds from friends, or display your personal QR code to collect instantly.',
    icon: 'qr',
    previewTitle: 'Incoming transfer',
    previewRows: [
      { label: 'Source', value: 'City Bank ··4821' },
      { label: 'Amount added', value: '+৳5,000', positive: true },
      { label: 'Settlement', value: 'Instant' },
    ],
    previewStatus: 'Funds safeguarded',
  },
  {
    id: 'send',
    number: '03',
    label: 'Send anywhere',
    title: 'Free person-to-person transfers',
    description:
      'Send to any payNEXT wallet or merchant by handle or QR code. Recipients see the confirmation in seconds with a clear receipt.',
    icon: 'send',
    previewTitle: 'Transfer receipt',
    previewRows: [
      { label: 'To', value: 'Nadia Rahman' },
      { label: 'Amount sent', value: '৳1,250' },
      { label: 'Transfer fee', value: '৳0', positive: true },
    ],
    previewStatus: 'Delivered in 1.4s',
  },
];

export function HowItWorksSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = STEPS[activeIndex];

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % STEPS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + STEPS.length) % STEPS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = STEPS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    setActiveIndex(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-t border-hairline bg-surface py-space-20 lg:py-space-24"
    >
      <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
        <div className="max-w-2xl">
          <Pill variant="brand">How it works</Pill>
          <h2 className="mt-space-4 text-h2-section font-bold text-ink">
            From sign-up to settled in three steps
          </h2>
          <p className="mt-space-3 text-body-lg text-ink-secondary">
            Designed to stay out of your way. Every transfer shows the exact amount, fee, and status
            before you tap send.
          </p>
        </div>

        <div className="mt-space-10 grid gap-space-8 lg:grid-cols-12 lg:items-center">
          <div
            role="tablist"
            aria-label="How payNEXT works steps"
            className="flex flex-col gap-space-3 lg:col-span-5"
          >
            {STEPS.map((step, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={step.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${step.id}`}
                  aria-selected={isSelected}
                  aria-controls={`panel-${step.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className={`flex w-full items-start gap-space-4 rounded-card border p-space-5 text-left transition-all duration-base ease-standard ${
                    isSelected
                      ? 'border-brand-border bg-canvas shadow-card'
                      : 'border-hairline bg-canvas/60 hover:border-brand-border hover:bg-canvas'
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-button text-body-sm font-semibold tabular-nums ${
                      isSelected
                        ? 'bg-brand-button text-canvas'
                        : 'bg-brand-tint text-brand-primary'
                    }`}
                  >
                    {step.number}
                  </span>
                  <span>
                    <span className="block text-base font-semibold text-ink">{step.label}</span>
                    <span className="mt-1 block text-body-sm text-ink-secondary">
                      {step.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            <div
              role="tabpanel"
              id={`panel-${active.id}`}
              aria-labelledby={`tab-${active.id}`}
              className="rounded-card border border-brand-border bg-brand-tint p-space-6 sm:p-space-10"
            >
              <Card className="mx-auto max-w-md p-space-6">
                <div className="flex items-center justify-between gap-space-4">
                  <div className="flex items-center gap-space-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-pill bg-brand-tint text-brand-primary">
                      <Icon name={active.icon} size={20} />
                    </span>
                    <div>
                      <p className="text-caption font-medium text-ink-muted">
                        Step {active.number}
                      </p>
                      <h3 className="text-h3-card font-semibold text-ink">{active.previewTitle}</h3>
                    </div>
                  </div>
                  <Pill variant="success">
                    <Icon name="check" size={14} className="text-success" />
                    {active.previewStatus}
                  </Pill>
                </div>

                <p className="mt-space-5 text-body-sm font-medium text-ink">{active.title}</p>

                <dl className="mt-space-4 divide-y divide-hairline rounded-button border border-hairline bg-surface px-space-4">
                  {active.previewRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between py-space-3 text-body-sm"
                    >
                      <dt className="text-ink-secondary">{row.label}</dt>
                      <dd
                        className={`font-semibold tabular-nums ${
                          row.positive ? 'text-success-text' : 'text-ink'
                        }`}
                      >
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
