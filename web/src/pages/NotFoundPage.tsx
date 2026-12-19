import { ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { Layout } from '../components/Layout';
import { Pill } from '../components/Pill';
import { useDocumentMeta } from '../lib/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta({
    title: 'Page not found — payNEXT',
    description: 'The page you requested could not be found. Return to the payNEXT home page.',
  });

  return (
    <Layout>
      <section className="mx-auto flex max-w-xl flex-col items-center px-space-4 py-space-24 text-center sm:px-space-6">
        <Pill variant="brand">404</Pill>
        <h1 className="mt-space-5 text-h2-section font-bold text-ink">
          We couldn&rsquo;t find that page.
        </h1>
        <p className="mt-space-3 text-body-lg text-ink-secondary">
          The link may have moved or been typed incorrectly. Everything else in payNEXT is right
          where you left it.
        </p>
        <div className="mt-space-8">
          <ButtonLink to="/" variant="primary" size="lg">
            <Icon name="arrow-left" size={18} />
            Back to home
          </ButtonLink>
        </div>
      </section>
    </Layout>
  );
}
