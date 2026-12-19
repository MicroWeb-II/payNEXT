import { type ClipboardEvent, type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { BrandLogo } from '../components/BrandLogo';
import { Button, ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { useDocumentMeta } from '../lib/useDocumentMeta';

type Step = 1 | 2 | 3;

const STEP_LABELS: { step: Step; label: string }[] = [
  { step: 1, label: 'Details' },
  { step: 2, label: 'Verify' },
  { step: 3, label: 'Ready' },
];

export function SignUpPage() {
  useDocumentMeta({
    title: 'Open a wallet — payNEXT',
    description: 'Create your free payNEXT digital wallet in three quick steps.',
  });

  const [step, setStep] = useState<Step>(1);
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [providerNotice, setProviderNotice] = useState('');

  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const isStrongEnough = password.length >= 8;
  const strengthPercent = Math.min(100, Math.round((password.length / 8) * 100));

  const handleDetailsSubmit = (event: FormEvent) => {
    event.preventDefault();
    setProviderNotice('');
    const trimmed = contact.trim();
    if (!trimmed) {
      setDetailsError('Please enter your phone number or email address to continue.');
      return;
    }
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const looksLikePhone = /^\+?[0-9\s-]{8,15}$/.test(trimmed);
    if (!looksLikeEmail && !looksLikePhone) {
      setDetailsError('That doesn’t look like a valid email or phone number yet.');
      return;
    }
    if (password.length < 8) {
      setDetailsError(
        'Use at least 8 characters for your password so your wallet stays protected.',
      );
      return;
    }
    setDetailsError('');
    setStep(2);
    window.setTimeout(() => otpRefs.current[0]?.focus(), 20);
  };

  const handleOtpChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    setOtpError('');
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6).split('');
    if (digits.length === 0) return;
    event.preventDefault();
    const next = ['', '', '', '', '', ''];
    digits.forEach((d, i) => {
      next[i] = d;
    });
    setOtp(next);
    setOtpError('');
    otpRefs.current[Math.min(digits.length, 5)]?.focus();
  };

  const handleVerifySubmit = (event: FormEvent) => {
    event.preventDefault();
    if (otp.some((d) => d === '')) {
      setOtpError('Please enter all 6 digits from your verification code.');
      return;
    }
    setOtpError('');
    setStep(3);
  };

  return (
    <AuthLayout>
      {/* 3-step pill progress */}
      <nav aria-label="Sign-up progress" className="mb-space-8">
        <ol className="flex items-center gap-space-2">
          {STEP_LABELS.map((item) => {
            const isActive = step === item.step;
            const isDone = step > item.step;
            return (
              <li key={item.step} className="flex-1">
                <span
                  aria-current={isActive ? 'step' : undefined}
                  className={`flex items-center justify-center gap-1.5 rounded-pill px-space-3 py-1.5 text-caption font-semibold transition-colors duration-fast ${
                    isActive
                      ? 'bg-brand-button text-canvas'
                      : isDone
                        ? 'bg-brand-tint text-brand-button'
                        : 'bg-surface text-ink-muted'
                  }`}
                >
                  {isDone && <Icon name="check" size={13} className="text-brand-button" />}
                  {item.label}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 && (
        <section aria-labelledby="signup-step1-title">
          <h1 id="signup-step1-title" className="text-h1-auth font-bold text-ink">
            Create your free wallet
          </h1>
          <p className="mt-space-2 text-body-sm text-ink-secondary">
            Start with your phone number or email. We&rsquo;ll send a quick 6-digit code to verify.
          </p>

          <form onSubmit={handleDetailsSubmit} noValidate className="mt-space-6 space-y-space-5">
            <div>
              <label htmlFor="signup-contact" className="block text-body-sm font-medium text-ink">
                Phone number or email
              </label>
              <input
                id="signup-contact"
                type="text"
                autoComplete="username"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  setDetailsError('');
                }}
                placeholder="you@example.com or +880 17..."
                className="mt-space-2 block w-full rounded-button border border-hairline bg-canvas px-space-4 py-space-3 text-body-sm text-ink placeholder:text-ink-muted focus:border-brand-button focus:outline-none focus:ring-2 focus:ring-brand-border"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-body-sm font-medium text-ink">
                Password
              </label>
              <div className="relative mt-space-2">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setDetailsError('');
                  }}
                  placeholder="At least 8 characters"
                  className="block w-full rounded-button border border-hairline bg-canvas py-space-3 pl-space-4 pr-12 text-body-sm text-ink placeholder:text-ink-muted focus:border-brand-button focus:outline-none focus:ring-2 focus:ring-brand-border"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-button p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
                >
                  <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} />
                </button>
              </div>

              <div className="mt-space-2">
                <div className="h-1.5 w-full overflow-hidden rounded-pill bg-surface">
                  <div
                    role="progressbar"
                    aria-label="Password strength"
                    aria-valuenow={password.length}
                    aria-valuemin={0}
                    aria-valuemax={8}
                    style={{ width: `${strengthPercent}%` }}
                    className={`h-full rounded-pill transition-all duration-base ease-standard ${
                      isStrongEnough ? 'bg-success' : 'bg-brand-primary'
                    }`}
                  />
                </div>
                <p
                  className={`mt-1 text-caption ${
                    isStrongEnough ? 'text-success-text' : 'text-ink-muted'
                  }`}
                >
                  {isStrongEnough
                    ? 'Great — password meets the 8-character minimum.'
                    : `${Math.max(0, 8 - password.length)} more character${
                        8 - password.length === 1 ? '' : 's'
                      } to reach a strong baseline.`}
                </p>
              </div>
            </div>

            {detailsError && (
              <p
                role="alert"
                className="rounded-button border border-error bg-surface px-space-3 py-space-2 text-body-sm text-ink"
              >
                {detailsError}
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth>
              Continue
              <Icon
                name="arrow-right"
                size={18}
                className="transition-transform duration-fast group-hover:translate-x-0.5"
              />
            </Button>
          </form>

          <div className="my-space-6 flex items-center gap-space-3 text-caption text-ink-muted">
            <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
            <span>or continue with</span>
            <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-2 gap-space-3">
            <Button
              variant="secondary"
              onClick={() => setProviderNotice('Google sign-up is preview-only in this demo.')}
            >
              Google
            </Button>
            <Button
              variant="secondary"
              onClick={() => setProviderNotice('Apple sign-up is preview-only in this demo.')}
            >
              Apple
            </Button>
          </div>

          {providerNotice && (
            <p role="status" className="mt-space-3 text-center text-caption text-ink-secondary">
              {providerNotice}
            </p>
          )}

          <p className="mt-space-6 text-center text-body-sm text-ink-secondary">
            Already have a wallet?{' '}
            <Link to="/login" className="font-semibold text-brand-button hover:text-brand-hover">
              Log in
            </Link>
          </p>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="signup-step2-title">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="mb-space-4 inline-flex items-center gap-1.5 rounded-button text-body-sm font-medium text-ink-secondary hover:text-ink"
          >
            <Icon name="arrow-left" size={16} />
            Back to details
          </button>

          <h1 id="signup-step2-title" className="text-h1-auth font-bold text-ink">
            Verify your account
          </h1>
          <p className="mt-space-2 text-body-sm text-ink-secondary">
            Enter the 6-digit code sent to <strong className="text-ink">{contact}</strong>. Any 6
            digits work in this interactive preview.
          </p>

          <form onSubmit={handleVerifySubmit} noValidate className="mt-space-6 space-y-space-6">
            <fieldset>
              <legend className="sr-only">6-digit verification code</legend>
              <div className="grid grid-cols-6 gap-space-2 sm:gap-space-3">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={1}
                    aria-label={`Digit ${index + 1}`}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={handleOtpPaste}
                    className="h-12 w-full rounded-button border border-hairline bg-canvas text-center text-h3-card font-bold tabular-nums text-ink focus:border-brand-button focus:outline-none focus:ring-2 focus:ring-brand-border sm:h-14"
                  />
                ))}
              </div>
            </fieldset>

            {otpError && (
              <p
                role="alert"
                className="rounded-button border border-error bg-surface px-space-3 py-space-2 text-body-sm text-ink"
              >
                {otpError}
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth>
              Verify code
            </Button>
          </form>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="signup-step3-title" role="status" className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-card border border-brand-border bg-brand-tint">
            <BrandLogo showWordmark={false} size="md" />
          </div>
          <h1 id="signup-step3-title" className="mt-space-6 text-h1-auth font-bold text-ink">
            You&rsquo;re ready to send money.
          </h1>
          <p className="mx-auto mt-space-3 max-w-sm text-body-sm text-ink-secondary">
            Your payNEXT wallet is verified and protected. Head to your dashboard to explore your
            balance, QR code, and activity feed.
          </p>
          <div className="mt-space-8">
            <ButtonLink to="/dashboard" variant="primary" size="lg" fullWidth>
              Go to dashboard
              <Icon
                name="arrow-right"
                size={18}
                className="transition-transform duration-fast group-hover:translate-x-0.5"
              />
            </ButtonLink>
          </div>
        </section>
      )}
    </AuthLayout>
  );
}
