import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RequireRole } from '../components/RouteGuards';
import { AuthProvider } from '../lib/auth';
import { DashboardPage } from '../pages/DashboardPage';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockAuthenticatedUser(
  role: 'user' | 'merchant' | 'admin',
  extra: { is_verified?: boolean; is_frozen?: boolean } = {},
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse({
          success: true,
          data: {
            user: {
              id: 'u1',
              email: 'test@paynext.local',
              full_name: 'Test User',
              role,
              status: 'active',
              is_verified: extra.is_verified ?? true,
              is_frozen: extra.is_frozen ?? false,
            },
            token: 'jwt-token',
          },
        });
      }
      if (url.endsWith('/api/v1/wallets')) {
        return jsonResponse({
          success: true,
          data: [
            {
              id: 'w-usd',
              user_id: 'u1',
              wallet_number: 'PAYNX-111111',
              currency: 'USD',
              balance: '125.50',
              status: 'active',
            },
            {
              id: 'w-bdt',
              user_id: 'u1',
              wallet_number: 'PAYNX-222222',
              currency: 'BDT',
              balance: '2400.00',
              status: 'active',
            },
          ],
        });
      }
      if (url.includes('/api/v1/history')) {
        return jsonResponse({
          success: true,
          data: [
            {
              id: 't1',
              wallet_id: 'w-usd',
              type: 'top_up',
              amount: '150.00',
              balance_after: '150.00',
              currency: 'USD',
              created_at: new Date().toISOString(),
            },
            {
              id: 't2',
              wallet_id: 'w-usd',
              type: 'transfer_out',
              amount: '24.50',
              balance_after: '125.50',
              currency: 'USD',
              created_at: new Date().toISOString(),
            },
          ],
        });
      }
      if (url.endsWith('/api/v1/payment-requests')) {
        return jsonResponse({ success: true, data: [] });
      }
      if (url.endsWith('/api/v1/merchants')) {
        return jsonResponse({
          success: true,
          data: [{ id: 'm1', name: 'Roast & Co.', status: 'active' }],
        });
      }
      return jsonResponse({ success: false, error: 'Not found' }, 404);
    }),
  );
}

describe('DashboardPage live API & RBAC', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads real wallet balances, switches currencies, filters activity, and hides Admin for standard users', async () => {
    mockAuthenticatedUser('user');
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByTestId('dashboard-balance')).toHaveTextContent('$125.50');
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'BDT' }));
    expect(await screen.findByTestId('dashboard-balance')).toHaveTextContent('৳2,400.00');

    await user.click(screen.getByRole('button', { name: 'Received' }));
    expect(screen.getByText('Top Up')).toBeInTheDocument();
    expect(screen.queryByText('Transfer Out')).not.toBeInTheDocument();
  });

  it('blocks non-admin users from /admin via RequireRole', async () => {
    mockAuthenticatedUser('user');
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <RequireRole roles={['admin']}>
                  <div>Secret Admin View</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByText('Secret Admin View')).not.toBeInTheDocument();
  });

  it('shows Admin link for admin role', async () => {
    mockAuthenticatedUser('admin');
    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByRole('link', { name: /^admin$/i })).toHaveAttribute('href', '/admin');
  });

  it('surfaces verification requirement in Add money flow for unverified users', async () => {
    mockAuthenticatedUser('user', { is_verified: false });
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText('Unverified')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add money/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /account not verified\. complete verification to add money\./i,
    );
  });
});
