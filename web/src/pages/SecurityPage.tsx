import { ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Icon, type IconName } from '../components/Icon';
import { Layout } from '../components/Layout';
import { SecurityPillarsSection } from '../components/SecurityPillarsSection';
import { useDocumentMeta } from '../lib/useDocumentMeta';

const PROTECTIONS: { icon: IconName; title: string; detail: string }[] = [
  {
    icon: 'building',
    title: 'Licensed payment rails',
    detail:
      'Transfers settle through regulated banking partners with strict reconciliation and audit trails.',
  },
  {
    icon: 'lock',
    title: 'Strict authentication controls',
    detail:
      'Salted bcrypt password hashing, short-lived JWT access tokens, refresh token rotation, and OTP verification.',
  },
  {
    icon: 'check-circle',
    title: 'Idempotent ledger design',
    detail:
      'Every debit and credit carries an idempotency key so retries or network drops never duplicate a charge.',
  },
  {
    icon: 'activity',
    title: 'Rate limiting and abuse defense',
    detail:
      'Per-IP and per-account rate limits protect login, OTP, and transfer endpoints from automated attacks.',
  },
];

export function SecurityPage() {
  useDocumentMeta({
    title: 'Security — payNEXT',
    description:
      'Learn how payNEXT safeguards customer funds with licensed payment rails, 256-bit encryption, 24/7 fraud monitoring, and an idempotent ledger.',
  });

  return (
    <Layout>
      <section className="bg-canvas py-space-16 lg:py-space-20">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-3xl">
            <h1 className="text-display font-bold text-ink">
              Security built into every transfer.
            </h1>
            <p className="mt-space-4 text-body-lg text-ink-secondary">
              payNEXT protects customer funds and account credentials with licensed settlement rails,
              256-bit encryption, and continuous fraud monitoring.
            </p>
            <div className="mt-space-8 flex flex-wrap gap-space-3">
              <ButtonLink to="/signup" variant="primary" size="lg">
                Open a free wallet
                <Icon name="arrow-right" size={18} />
              </ButtonLink>
              <ButtonLink to="/help" variant="secondary" size="lg">
                Read security FAQs
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <SecurityPillarsSection />

      <section className="border-t border-hairline bg-canvas py-space-16 lg:py-space-20">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-2xl">
            <h2 className="text-h2-section font-bold text-ink">Concrete technical protections</h2>
            <p className="mt-space-3 text-body-lg text-ink-secondary">
              Defense in depth across authentication, API traffic, and database storage.
            </p>
          </div>

          <div className="mt-space-10 grid gap-space-6 md:grid-cols-2">
            {PROTECTIONS.map((item) => (
              <Card key={item.title} className="flex items-start gap-space-4 p-space-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                  <Icon name={item.icon} size={20} />
                </span>
                <div>
                  <h3 className="text-h3-card font-semibold text-ink">{item.title}</h3>
                  <p className="mt-space-2 text-body-sm text-ink-secondary">{item.detail}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  );
}
