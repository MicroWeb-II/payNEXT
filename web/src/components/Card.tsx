import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'surface' | 'tint' | 'dark';
  interactive?: boolean;
  children: ReactNode;
}

const VARIANTS = {
  default: 'bg-canvas border border-hairline shadow-card',
  surface: 'bg-surface border border-hairline',
  tint: 'bg-brand-tint border border-brand-border',
  dark: 'bg-dark-container border border-dark-outline text-dark-on-surface',
} as const;

export function Card({
  variant = 'default',
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-card ${VARIANTS[variant]} ${
        interactive
          ? 'transition-all duration-base ease-standard hover:-translate-y-0.5 hover:border-brand-border hover:shadow-card-hover'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
