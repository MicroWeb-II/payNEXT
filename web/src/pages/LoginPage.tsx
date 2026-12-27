import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useDocumentMeta } from '../lib/useDocumentMeta';

export function LoginPage() {
  useDocumentMeta({
    title: 'Log in — payNEXT',
    description: 'Sign in to your payNEXT wallet to send money and track recent activity.',
  });

  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setNotice('');
    if (!identifier.trim()) {
      setError('Please enter the email or phone number linked to your wallet.');
      return;
    }
    if (!password) {
      setError('Please enter your password to sign in.');
      return;
    }
    setError('');
    navigate('/dashboard');
  };

  return (
    <AuthLayout>
      <section aria-labelledby="login-title">
        <h1 id="login-title" className="text-h1-auth font-bold text-ink">
          Welcome back
        </h1>
        <p className="mt-space-2 text-body-sm text-ink-secondary">
          Sign in to access your balance, send transfers, and view recent activity.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-space-6 space-y-space-5">
          <div>
            <label htmlFor="login-identifier" className="block text-body-sm font-medium text-ink">
              Email or phone number
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setError('');
              }}
              placeholder="you@example.com or +880 17..."
              className="mt-space-2 block w-full rounded-button border border-hairline bg-canvas px-space-4 py-space-3 text-body-sm text-ink placeholder:text-ink-muted focus:border-brand-button focus:outline-none focus:ring-2 focus:ring-brand-border"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-body-sm font-medium text-ink">
                Password
              </label>
              <button
                type="button"
                onClick={() =>
                  setNotice('Password reset instructions would be sent in a live environment.')
                }
                className="rounded text-caption font-medium text-brand-button hover:text-brand-hover"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative mt-space-2">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Enter your password"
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
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-button border border-error bg-surface px-space-3 py-space-2 text-body-sm text-ink"
            >
              {error}
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="rounded-button border border-brand-border bg-brand-tint px-space-3 py-space-2 text-body-sm text-ink"
            >
              {notice}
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
            onClick={() => setNotice('Google sign-in is preview-only in this demo.')}
          >
            Google
          </Button>
          <Button
            variant="secondary"
            onClick={() => setNotice('Apple sign-in is preview-only in this demo.')}
          >
            Apple
          </Button>
        </div>

        <p className="mt-space-6 text-center text-body-sm text-ink-secondary">
          New to payNEXT?{' '}
          <Link to="/signup" className="font-semibold text-brand-button hover:text-brand-hover">
            Open a free wallet
          </Link>
        </p>
      </section>
    </AuthLayout>
  );
}
