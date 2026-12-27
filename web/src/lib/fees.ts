export const FEE_SLIDER_MIN = 100;
export const FEE_SLIDER_MAX = 50_000;
export const FEE_SLIDER_STEP = 100;
export const FEE_SLIDER_DEFAULT = 1_000;
export const MERCHANT_FEE_RATE = 0.005; // 0.5%

export interface FeeBreakdown {
  amount: number;
  personalFee: number;
  personalReceive: number;
  merchantFee: number;
  merchantReceive: number;
}

export function clampFeeAmount(value: number): number {
  if (!Number.isFinite(value)) return FEE_SLIDER_DEFAULT;
  return Math.min(FEE_SLIDER_MAX, Math.max(FEE_SLIDER_MIN, Math.round(value)));
}

export function calculateFees(amountInput: number): FeeBreakdown {
  const amount = clampFeeAmount(amountInput);
  const merchantFee = Math.round(amount * MERCHANT_FEE_RATE * 100) / 100;
  const merchantReceive = Math.round((amount - merchantFee) * 100) / 100;

  return {
    amount,
    personalFee: 0,
    personalReceive: amount,
    merchantFee,
    merchantReceive,
  };
}

export function formatBdt(amount: number, options?: { alwaysShowDecimals?: boolean }): string {
  const hasDecimals = options?.alwaysShowDecimals || !Number.isInteger(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `৳${formatted}`;
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
