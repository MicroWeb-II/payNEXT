import { Icon, type IconName } from './Icon';

const SECURITY_PILLARS: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'lock',
    title: '256-bit encryption',
    description:
      'Sessions, API requests, and stored credentials are protected with TLS 1.3 in transit and strong encryption at rest.',
  },
  {
    icon: 'shield',
    title: 'Safeguarded customer funds',
    description:
      'Customer balances are held 1:1 in ring-fenced settlement accounts and reconciled against the ledger daily.',
  },
  {
    icon: 'activity',
    title: '24/7 fraud monitoring',
    description:
      'Automated anomaly detection, rate limits, and an idempotent ledger stop duplicate debits and suspicious transfers.',
  },
];

export function SecurityPillarsSection() {
  return (
    <section
      id="security"
      className="scroll-mt-20 border-t border-hairline bg-surface py-space-16 lg:py-space-20"
    >
      <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
        <div className="max-w-2xl">
          <h2 className="text-h2-section font-bold text-ink">
            How payNEXT protects accounts and balances
          </h2>
          <p className="mt-space-3 text-body-lg text-ink-secondary">
            Every payment passes through encryption, account-level safeguards, and continuous risk
            checks.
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
  );
}
