import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../lib/auth';
import { SignUpPage } from '../pages/SignUpPage';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('SignUpPage connected registration flow', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/v1/auth/refresh')) {
          return jsonResponse({ success: false, error: 'No session' }, 401);
        }
        if (url.endsWith('/api/v1/auth/register')) {
          return jsonResponse(
            {
              success: true,
              data: {
                user: {
                  id: 'u1',
                  email: 'nadia@example.com',
                  full_name: 'Nadia Rahman',
                  role: 'user',
                  status: 'active',
                },
                wallet: {
                  id: 'w1',
                  user_id: 'u1',
                  wallet_number: 'PAYNX-123456',
                  currency: 'USD',
                  balance: '0.00',
                  status: 'active',
                },
                token: 'access-token-123',
              },
            },
            201,
          );
        }
        return jsonResponse({ success: false, error: 'Not found' }, 404);
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates fields, enforces password policy, registers via API, and shows new wallet number', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <SignUpPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByRole('heading', { name: /create your free wallet/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/full name/i);

    await user.type(screen.getByLabelText(/full name/i), 'Nadia Rahman');
    await user.type(screen.getByLabelText(/email address/i), 'nadia@example.com');
    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.type(passwordInput, 'onlyletters');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/letter and a number/i);

    await user.type(passwordInput, '123');
    expect(screen.getByText(/meets security requirements/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(
      await screen.findByRole('heading', { name: /you’re ready to send money/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/PAYNX-123456/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});
