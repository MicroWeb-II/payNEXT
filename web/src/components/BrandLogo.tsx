interface BrandLogoProps {
  /** Use on dark backgrounds (#0B1220) to place the original logo inside a high-contrast chip. */
  variant?: 'light' | 'dark';
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { img: 'h-8 w-8', chip: 'h-9 w-9 p-1', text: 'text-base' },
  md: { img: 'h-9 w-9', chip: 'h-10 w-10 p-1', text: 'text-lg' },
  lg: { img: 'h-11 w-11', chip: 'h-12 w-12 p-1.5', text: 'text-xl' },
} as const;

export function BrandLogo({
  variant = 'light',
  showWordmark = true,
  size = 'md',
  className = '',
}: BrandLogoProps) {
  const s = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-space-2 select-none ${className}`}>
      {variant === 'dark' ? (
        <span
          className={`inline-flex items-center justify-center rounded-button bg-brand-tint ${s.chip}`}
        >
          <img
            src="/brand/payNEXT_logo.png"
            alt="payNEXT logo"
            className="h-full w-full object-contain"
          />
        </span>
      ) : (
        <img
          src="/brand/payNEXT_logo.png"
          alt="payNEXT logo"
          className={`${s.img} object-contain`}
        />
      )}
      {showWordmark && (
        <span
          className={`font-bold tracking-tight ${s.text} ${
            variant === 'dark' ? 'text-dark-on-surface' : 'text-ink'
          }`}
        >
          pay
          <span className={variant === 'dark' ? 'text-brand-border' : 'text-brand-button'}>
            NEXT
          </span>
        </span>
      )}
    </span>
  );
}
