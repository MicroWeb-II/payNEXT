import { ButtonLink } from '../components/Button';
import { FeatureBentoSection } from '../components/FeatureBentoSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { Icon } from '../components/Icon';
import { Layout } from '../components/Layout';
import { useDocumentMeta } from '../lib/useDocumentMeta';

export function ProductPage() {
  useDocumentMeta({
    title: 'Product — payNEXT',
    description:
      'Explore payNEXT wallet features: instant transfers, QR payments, BDT and USD balances, merchant tools, and spending summaries.',
  });

  return (
    <Layout>
      <section className="bg-canvas py-space-16 lg:py-space-20">
        <div className="mx-auto max-w-7xl px-space-4 sm:px-space-6 lg:px-space-8">
          <div className="max-w-3xl">
            <h1 className="text-display font-bold text-ink">
              Wallet tools built for everyday payments.
            </h1>
            <p className="mt-space-4 text-body-lg text-ink-secondary">
              payNEXT combines person-to-person transfers, QR checkout, multi-currency balances, and
              merchant payouts inside one digital wallet platform.
            </p>
            <div className="mt-space-8 flex flex-wrap gap-space-3">
              <ButtonLink to="/signup" variant="primary" size="lg">
                Open a free wallet
                <Icon
                  name="arrow-right"
                  size={18}
                  className="transition-transform duration-fast group-hover:translate-x-0.5"
                />
              </ButtonLink>
              <ButtonLink to="/dashboard" variant="secondary" size="lg">
                View dashboard demo
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <FeatureBentoSection />
      <HowItWorksSection />
    </Layout>
  );
}
