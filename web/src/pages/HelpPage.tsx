import { ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Icon, type IconName } from '../components/Icon';
import { Layout } from '../components/Layout';
import { useDocumentMeta } from '../lib/useDocumentMeta';

const GUIDES: { icon: IconName; title: string; steps: string }[] = [
  {
    icon: 'plus',
    title: 'Add money',
    steps: 'Open your dashboard, select Add money, choose a linked bank or card, and confirm.',
  },
  {
    icon: 'send',
    title: 'Send money',
    steps: 'Tap Send, enter a phone number or wallet handle, review the ৳0 fee, and submit.',
  },
  {
    icon: 'request',
    title: 'Request money',
    steps: 'Select Request, enter the amount, and share the generated link or handle.',
  },
  {
    icon: 'qr',
    title: 'Pay with QR',
    steps: 'Tap Scan/Pay at checkout, confirm the merchant name and amount, and approve.',
  },
];

const FAQS = [
  {
    q: 'How long do transfers take?',
    a: 'Transfers between payNEXT wallets settle immediately. Both sender and recipient receive a receipt in their activity feed.',
  },
  {
    q: 'What are the transfer fees?',
    a: 'Personal transfers are free with no monthly fee. Merchant accounts pay a flat 0.5% fee on received payments.',
  },
  {
    q: 'How does account verification work?',
    a: 'New accounts verify their phone number or email with a 6-digit one-time code during sign-up. Higher transfer limits require identity verification.',
  },
  {
    q: 'What are the default wallet limits?',
    a: 'Standard verified personal accounts can send up to ৳50,000 per transaction. Merchant accounts can request higher settlement limits.',
  },
] as const;

export function HelpPage() {
  useDocumentMeta({
    title: 'Help — payNEXT',
    description:
      'Find answers on adding money, sending and requesting transfers, QR payments, account verification, transfer limits, and support.',
  });

  return (
    <Layout>
      <section className="bg-canvas py-space-16 lg:py-space-20">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-3xl">
            <h1 className="text-display font-bold text-ink">Help and common questions.</h1>
            <p className="mt-space-4 text-body-lg text-ink-secondary">
              Guides for adding money, sending transfers, QR checkout, verification, and account
              limits.
            </p>
          </div>

          <div className="mt-space-10 grid gap-space-5 sm:grid-cols-2 lg:grid-cols-4">
            {GUIDES.map((guide) => (
              <Card key={guide.title} className="p-space-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                  <Icon name={guide.icon} size={20} />
                </span>
                <h2 className="mt-space-4 text-h3-card font-semibold text-ink">{guide.title}</h2>
                <p className="mt-space-2 text-body-sm text-ink-secondary">{guide.steps}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-hairline bg-surface py-space-16 lg:py-space-20">
        <div className="mx-auto max-w-4xl px-space-4 sm:px-space-6 lg:px-space-8">
          <h2 className="text-h2-section font-bold text-ink">Frequently asked questions</h2>
          <div className="mt-space-8 space-y-space-4">
            {FAQS.map((item) => (
              <Card key={item.q} className="p-space-6">
                <h3 className="text-h3-card font-semibold text-ink">{item.q}</h3>
                <p className="mt-space-2 text-body-sm text-ink-secondary">{item.a}</p>
              </Card>
            ))}
          </div>

          <Card variant="tint" className="mt-space-10 p-space-6 sm:p-space-8">
            <div className="flex flex-col items-start justify-between gap-space-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-h3-card font-semibold text-ink">Still need support?</h3>
                <p className="mt-space-1 text-body-sm text-ink-secondary">
                  Support desk integration is pending for this preview. Reach out to your project
                  admin or inspect the live wallet flow.
                </p>
              </div>
              <ButtonLink to="/dashboard" variant="primary">
                Open dashboard demo
              </ButtonLink>
            </div>
          </Card>
        </div>
      </section>
    </Layout>
  );
}
