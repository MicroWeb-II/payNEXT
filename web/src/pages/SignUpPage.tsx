import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { BrandLogo } from '../components/BrandLogo';
import { Button, ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { ApiClientError, type Wallet } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentMeta } from '../lib/useDocumentMeta';

type Step = 1 | 2;

const STEP_LABELS: { step: Step; label: string }[] = [
  { step: 1, label: 'Details' },
  { step: 2, label: 'Ready' },
];

export function SignUpPage() {
  useDocumentMeta({
    title: 'Open a wallet — payNEXT',
    description: 'Create your free payNEXT digital wallet connected to your PostgreSQL ledger.',
  });

  const { register } = useAuth();
  const [step, setStep] = useState<Step>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdWallet, setCreatedWallet] = useState<Wallet | null>(null);

  const hasLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const isStrongEnough = hasLength && hasLetter && hasNumber;
  const strengthScore =
    (hasLength ? 50 : Math.min(45, password.length * 6)) +
    (hasLetter ? 25 : 0) +
    (hasNumber ? 25 : 0);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isStrongEnough) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await register({
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone || undefined,
        password,
      });
      setCreatedWallet(result.wallet);
      setStep(2);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to create your account right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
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
            Register an account to receive your instant USD wallet number (`PAYNX-xxxxxx`).
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-space-6 space-y-space-4">
            <div>
              <label htmlFor="signup-name" className="block text-body-sm font-medium text-ink">
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setError('');
                }}
                placeholder="Nadia Rahman"
                className="mt-space-2 block w-full rounded-button border border-hairline bg-canvas px-space-4 py-space-3 text-body-sm text-ink placeholder:text-ink-muted focus:border-brand-button focus:outline-none focus:ring-2 focus:ring-brand-border"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-body-sm font-medium text-ink">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="you@example.com"
                className="mt-space-2 block w-full rounded-button border border-hairline bg-canvas px-space-4 py-space-3 text-body-sm text-ink placeholder:text-ink-muted focus:border-brand-button focus:outline-none focus:ring-2 focus:ring-brand-border"
              />
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-body-sm font-medium text-ink">
                Phone number <span className="text-ink-muted">(optional)</span>
              </label>
              <input
                id="signup-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError('');
                }}
                placeholder="+880 1700 000000"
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
                    setError('');
                  }}
                  placeholder="At least 8 characters, letter + number"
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
                    aria-valuenow={strengthScore}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{ width: `${strengthScore}%` }}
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
                    ? 'Password meets security requirements.'
                    : 'Use at least 8 characters with one letter and one number.'}
                </p>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-button border border-error bg-surface px-space-3 py-space-2 text-body-sm text-ink"
              >
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create account'}
              <Icon
                name="arrow-right"
                size={18}
                className="transition-transform duration-fast group-hover:translate-x-0.5"
              />
            </Button>
          </form>

          <p className="mt-space-6 text-center text-body-sm text-ink-secondary">
            Already have a wallet?{' '}
            <Link to="/login" className="font-semibold text-brand-button hover:text-brand-hover">
              Log in
            </Link>
          </p>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="signup-step2-title" role="status" className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-card border border-brand-border bg-brand-tint">
            <BrandLogo showWordmark={false} size="md" />
          </div>
          <h1 id="signup-step2-title" className="mt-space-6 text-h1-auth font-bold text-ink">
            You&rsquo;re ready to send money.
          </h1>
          <p className="mx-auto mt-space-3 max-w-sm text-body-sm text-ink-secondary">
            Your payNEXT account and wallet are created in PostgreSQL.
          </p>
          {createdWallet && (
            <p className="mt-space-4 inline-flex items-center gap-2 rounded-pill border border-brand-border bg-brand-tint px-space-4 py-space-2 text-body-sm font-semibold tabular-nums text-brand-button">
              {createdWallet.wallet_number} ({createdWallet.currency})
            </p>
          )}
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
