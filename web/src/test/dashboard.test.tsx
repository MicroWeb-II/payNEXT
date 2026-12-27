import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DashboardPage } from '../pages/DashboardPage';

describe('DashboardPage interactions', () => {
  it('switches currency, filters activity, and renders the empty state', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('dashboard-balance')).toHaveTextContent('৳48,250.00');
    await user.click(screen.getByRole('button', { name: 'USD' }));
    expect(screen.getByTestId('dashboard-balance')).toHaveTextContent('$');

    await user.click(screen.getByRole('button', { name: 'Received' }));
    expect(screen.getByText('Nadia Rahman')).toBeInTheDocument();
    expect(screen.queryByText('Roast & Co.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /empty view/i }));
    expect(screen.getByText(/no transactions match this filter/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add money to get started/i })).toBeInTheDocument();
  });
});
