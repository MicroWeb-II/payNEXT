import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'dark-primary';
type ButtonSize = 'sm' | 'md' | 'lg';

const BASE =
  'group inline-flex items-center justify-center gap-space-2 rounded-button font-semibold ' +
  'transition-all duration-fast ease-standard ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-button ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-button text-canvas hover:bg-brand-hover shadow-sm hover:shadow-card',
  secondary:
    'bg-canvas text-ink border border-hairline hover:bg-surface hover:border-brand-border',
  ghost: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface',
  'dark-primary':
    'bg-brand-button text-canvas hover:bg-brand-hover focus-visible:outline-brand-border shadow-card',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-space-4 py-space-2 text-body-sm',
  md: 'px-space-5 py-space-3 text-body-sm',
  lg: 'px-space-6 py-3.5 text-base',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </Link>
  );
}
