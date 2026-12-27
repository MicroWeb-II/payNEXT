import { describe, expect, it } from 'vitest';
import {
  FEE_SLIDER_DEFAULT,
  FEE_SLIDER_MAX,
  FEE_SLIDER_MIN,
  calculateFees,
  clampFeeAmount,
  formatBdt,
  formatUsd,
} from '../lib/fees';

describe('fee calculation', () => {
  it('calculates default 1,000 BDT transfer accurately', () => {
    const result = calculateFees(FEE_SLIDER_DEFAULT);
    expect(result).toEqual({
      amount: 1000,
      personalFee: 0,
      personalReceive: 1000,
      merchantFee: 5,
      merchantReceive: 995,
    });
  });

  it('handles minimum and maximum bounds', () => {
    expect(calculateFees(FEE_SLIDER_MIN)).toEqual({
      amount: 100,
      personalFee: 0,
      personalReceive: 100,
      merchantFee: 0.5,
      merchantReceive: 99.5,
    });
    expect(calculateFees(FEE_SLIDER_MAX)).toEqual({
      amount: 50000,
      personalFee: 0,
      personalReceive: 50000,
      merchantFee: 250,
      merchantReceive: 49750,
    });
  });

  it('clamps out-of-range and non-finite values', () => {
    expect(clampFeeAmount(-50)).toBe(FEE_SLIDER_MIN);
    expect(clampFeeAmount(999999)).toBe(FEE_SLIDER_MAX);
    expect(clampFeeAmount(Number.NaN)).toBe(FEE_SLIDER_DEFAULT);
  });

  it('formats BDT and USD currency values', () => {
    expect(formatBdt(1000)).toBe('৳1,000');
    expect(formatBdt(99.5)).toBe('৳99.50');
    expect(formatBdt(48250, { alwaysShowDecimals: true })).toBe('৳48,250.00');
    expect(formatUsd(410.25)).toBe('$410.25');
  });
});
