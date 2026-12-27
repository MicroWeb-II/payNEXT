import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PricingSection } from '../components/PricingSection';

describe('PricingSection interactive fee calculator', () => {
  it('renders labeled slider with default 1,000 BDT results and updates dynamically', () => {
    render(
      <MemoryRouter>
        <PricingSection />
      </MemoryRouter>,
    );

    const slider = screen.getByLabelText(/transfer amount/i);
    expect(slider).toHaveAttribute('min', '100');
    expect(slider).toHaveAttribute('max', '50000');
    expect(slider).toHaveAttribute('step', '100');
    expect(slider).toHaveValue('1000');
    expect(slider).toHaveAttribute('aria-valuetext', '৳1,000 transfer amount');

    expect(screen.getByTestId('personal-receive')).toHaveTextContent('৳1,000');
    expect(screen.getByTestId('merchant-receive')).toHaveTextContent('৳995');

    fireEvent.change(slider, { target: { value: '10000' } });

    expect(slider).toHaveAttribute('aria-valuetext', '৳10,000 transfer amount');
    expect(screen.getByTestId('personal-receive')).toHaveTextContent('৳10,000');
    expect(screen.getByTestId('merchant-receive')).toHaveTextContent('৳9,950');
    expect(screen.getByTestId('merchant-fee')).toHaveTextContent('৳50');
  });
});
