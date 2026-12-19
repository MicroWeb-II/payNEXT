import { Card } from '../components/Card';
import { Layout } from '../components/Layout';
import { PricingSection } from '../components/PricingSection';
import { useDocumentMeta } from '../lib/useDocumentMeta';

const FEE_SUMMARY = [
  { label: 'Account opening & monthly fee', value: '৳0' },
  { label: 'Personal transfers (send & receive)', value: '৳0' },
  { label: 'Merchant QR & checkout receive fee', value: '0.5%' },
  { label: 'Minimum wallet balance', value: 'None' },
] as const;

export function PricingPage() {
  useDocumentMeta({
    title: 'Pricing — payNEXT',
    description:
      'Transparent payNEXT fees: free personal transfers, 0.5% merchant receive fee, and no monthly charge. Estimate payouts with the BDT calculator.',
  });

  return (
    <Layout>
      <section className="bg-canvas py-space-16 lg:py-space-20">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-3xl">
            <h1 className="text-display font-bold text-ink">
              Simple fees with no monthly charge.
            </h1>
            <p className="mt-space-4 text-body-lg text-ink-secondary">
              Personal accounts send and receive free. Merchants pay a flat 0.5% fee on received
              payments.
            </p>
          </div>

          <div className="mt-space-10 grid gap-space-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEE_SUMMARY.map((item) => (
              <Card key={item.label} className="p-space-5">
                <p className="text-caption font-medium text-ink-muted">{item.label}</p>
                <p className="mt-space-2 text-h1-auth font-bold tabular-nums text-ink">
                  {item.value}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <PricingSection />
    </Layout>
  );
}
