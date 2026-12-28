import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../lib/auth';
import { HelpPage } from '../pages/HelpPage';
import { LandingPage } from '../pages/LandingPage';
import { PricingPage } from '../pages/PricingPage';
import { ProductPage } from '../pages/ProductPage';
import { SecurityPage } from '../pages/SecurityPage';

function renderRoutes(initialEntry: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/product" element={<ProductPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/help" element={<HelpPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('multi-page routing and navigation', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: false }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it('wires navbar and footer links to dedicated page routes without hash anchors', () => {
    renderRoutes('/');

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(primaryNav).getByRole('link', { name: 'Product' })).toHaveAttribute(
      'href',
      '/product',
    );
    expect(within(primaryNav).getByRole('link', { name: 'Pricing' })).toHaveAttribute(
      'href',
      '/pricing',
    );
    expect(within(primaryNav).getByRole('link', { name: 'Security' })).toHaveAttribute(
      'href',
      '/security',
    );
    expect(within(primaryNav).getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Product' })).toHaveAttribute(
      'href',
      '/product',
    );
    expect(within(footer).getByRole('link', { name: 'Pricing' })).toHaveAttribute(
      'href',
      '/pricing',
    );
    expect(within(footer).getByRole('link', { name: 'Security' })).toHaveAttribute(
      'href',
      '/security',
    );
    expect(within(footer).getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');

    const allLinks = [
      ...within(primaryNav).getAllByRole('link'),
      ...within(footer).getAllByRole('link'),
    ];
    for (const link of allLinks) {
      expect(link.getAttribute('href') ?? '').not.toMatch(/\/#/);
    }
  });

  it('renders focused landing page with revised next-generation wallet copy', () => {
    renderRoutes('/');

    expect(
      screen.getByRole('heading', { level: 1, name: /the next-generation digital wallet/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/built for everyday transfers/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/move money without the friction/i)).not.toBeInTheDocument();
  });

  it('renders /product page heading and interactive step tabs', () => {
    renderRoutes('/product');

    expect(
      screen.getByRole('heading', { level: 1, name: /wallet tools built for everyday payments/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: /how paynext works/i })).toBeInTheDocument();
  });

  it('renders /pricing page heading and working fee calculator', () => {
    renderRoutes('/pricing');

    expect(
      screen.getByRole('heading', { level: 1, name: /simple fees with no monthly charge/i }),
    ).toBeInTheDocument();

    const slider = screen.getByLabelText(/transfer amount/i);
    fireEvent.change(slider, { target: { value: '20000' } });
    expect(screen.getByTestId('personal-receive')).toHaveTextContent('৳20,000');
    expect(screen.getByTestId('merchant-receive')).toHaveTextContent('৳19,900');
  });

  it('renders /security page heading and protections', () => {
    renderRoutes('/security');

    expect(
      screen.getByRole('heading', { level: 1, name: /security built into every transfer/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/idempotent ledger design/i)).toBeInTheDocument();
  });

  it('renders /help page heading and FAQs', () => {
    renderRoutes('/help');

    expect(
      screen.getByRole('heading', { level: 1, name: /help and common questions/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/how long do transfers take/i)).toBeInTheDocument();
  });
});
