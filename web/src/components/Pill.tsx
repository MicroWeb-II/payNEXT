import type { HTMLAttributes, ReactNode } from 'react';

type PillVariant = 'brand' | 'success' | 'warning' | 'error' | 'neutral' | 'dark';

const VARIANTS: Record<PillVariant, string> = {
  brand: 'bg-brand-tint text-brand-button border border-brand-border',
  success: 'bg-surface text-success-text border border-hairline',
  warning: 'bg-surface text-ink border border-warning',
  error: 'bg-surface text-ink border border-error',
  neutral: 'bg-surface text-ink-secondary border border-hairline',
  dark: 'bg-dark-container text-dark-on-surface-variant border border-dark-outline',
};

interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: PillVariant;
  children: ReactNode;
}

export function Pill({ variant = 'brand', className = '', children, ...rest }: PillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill px-space-3 py-1 text-caption font-medium ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
}
