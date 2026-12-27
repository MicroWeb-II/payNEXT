import { Layout } from '../components/Layout';
import { Pill } from '../components/Pill';
import { useDocumentMeta } from '../lib/useDocumentMeta';

interface LegalSection {
  heading: string;
  body: string;
}

interface LegalPageProps {
  title: string;
  metaTitle: string;
  metaDescription: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export function LegalPage({
  title,
  metaTitle,
  metaDescription,
  updated,
  intro,
  sections,
}: LegalPageProps) {
  useDocumentMeta({ title: metaTitle, description: metaDescription });

  return (
    <Layout>
      <article className="mx-auto max-w-3xl px-space-4 py-space-16 sm:px-space-6 lg:px-space-8 lg:py-space-20">
        <Pill variant="neutral">Last updated {updated}</Pill>
        <h1 className="mt-space-4 text-h2-section font-bold text-ink">{title}</h1>
        <p className="mt-space-4 text-body-lg text-ink-secondary">{intro}</p>

        <div className="mt-space-10 space-y-space-8 border-t border-hairline pt-space-8">
          {sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-h3-card font-semibold text-ink">{section.heading}</h2>
              <p className="mt-space-2 text-body-sm leading-relaxed text-ink-secondary">
                {section.body}
              </p>
            </section>
          ))}
        </div>
      </article>
    </Layout>
  );
}

export function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      metaTitle="Terms of Service — payNEXT"
      metaDescription="Read the terms governing personal and merchant use of the payNEXT digital wallet platform."
      updated="December 2026"
      intro="These terms explain how personal and merchant accounts operate on payNEXT, including transparent fee rules, transfer limits, and account responsibilities."
      sections={[
        {
          heading: '1. Account eligibility & verification',
          body: 'You must provide accurate contact details and complete one-time verification to open a wallet. Keep your password and verification codes private; you are responsible for activity authorized from your account.',
        },
        {
          heading: '2. Transfers & transparent fees',
          body: 'Sending money between payNEXT personal wallets is free with no monthly account fee. Merchant accounts incur a flat 0.5% receive fee on settled payments, clearly shown before confirmation.',
        },
        {
          heading: '3. Acceptable use & safeguards',
          body: 'payNEXT may temporarily pause transfers flagged by automated fraud checks to protect both senders and recipients. Accounts may not be used for unlawful payments, deceptive sales, or circumventing platform limits.',
        },
        {
          heading: '4. Demo scope',
          body: 'This web application showcases the payNEXT marketing experience and interactive product UI. No real funds are held or transferred by this client preview.',
        },
      ]}
    />
  );
}

export function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      metaTitle="Privacy Policy — payNEXT"
      metaDescription="Learn how payNEXT collects, protects, and limits the use of account and transaction data."
      updated="December 2026"
      intro="payNEXT collects only the minimum information required to verify your identity, move payments reliably, and detect fraud."
      sections={[
        {
          heading: '1. Information we collect',
          body: 'When you sign up on the live platform, we process your contact identifier, salted password hash, verification status, and ledger entries needed to display your balance and receipts.',
        },
        {
          heading: '2. How we protect data',
          body: 'Traffic is encrypted in transit with TLS 1.3. Sensitive secrets and credentials are stored outside client code, and internal telemetry excludes raw passwords and bearer tokens.',
        },
        {
          heading: '3. Your controls',
          body: 'You can request a copy of your account history, update contact preferences, or close your wallet at any time subject to statutory financial record-keeping requirements.',
        },
      ]}
    />
  );
}

export function LicensesPage() {
  return (
    <LegalPage
      title="Open Source Licenses"
      metaTitle="Licenses — payNEXT"
      metaDescription="Third-party open-source packages, fonts, and licenses used by the payNEXT web application."
      updated="December 2026"
      intro="The payNEXT website is built with open-source software and self-hosted typography. Key packages and their licenses are listed below."
      sections={[
        {
          heading: 'Core UI & routing',
          body: 'React, React DOM, and React Router are distributed under the MIT License. Vite and TypeScript are licensed under the MIT and Apache-2.0 licenses respectively.',
        },
        {
          heading: 'Styling & typography',
          body: 'Tailwind CSS is licensed under the MIT License. The Inter typeface is bundled locally via @fontsource/inter under the SIL Open Font License 1.1.',
        },
        {
          heading: 'Testing & code quality',
          body: 'Vitest, Testing Library, ESLint, and Prettier are used solely during development and verification under the MIT License.',
        },
      ]}
    />
  );
}
