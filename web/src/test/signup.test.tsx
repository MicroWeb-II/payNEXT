import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SignUpPage } from '../pages/SignUpPage';

describe('SignUpPage 3-step flow', () => {
  it('validates step 1, toggles password, advances OTP, and completes sign-up', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /create your free wallet/i })).toBeInTheDocument();

    // Validation on empty submit
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/phone number or email/i);

    // Fill valid email + toggle password visibility
    await user.type(screen.getByLabelText(/phone number or email/i), 'nadia@example.com');
    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.type(passwordInput, 'short');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);

    await user.type(passwordInput, 'pass!');
    expect(screen.getByText(/meets the 8-character minimum/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Step 2: OTP auto-advance
    expect(screen.getByRole('heading', { name: /verify your account/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /verify code/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/all 6 digits/i);

    const digit1 = screen.getByLabelText('Digit 1');
    await user.type(digit1, '1');
    expect(screen.getByLabelText('Digit 2')).toHaveFocus();
    await user.type(screen.getByLabelText('Digit 2'), '2');
    await user.type(screen.getByLabelText('Digit 3'), '3');
    await user.type(screen.getByLabelText('Digit 4'), '4');
    await user.type(screen.getByLabelText('Digit 5'), '5');
    await user.type(screen.getByLabelText('Digit 6'), '6');

    await user.click(screen.getByRole('button', { name: /verify code/i }));

    // Step 3: Ready
    expect(
      screen.getByRole('heading', { name: /you’re ready to send money/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});
