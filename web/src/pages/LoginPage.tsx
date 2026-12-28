import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ApiClientError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentMeta } from '../lib/useDocumentMeta';

export function LoginPage() {
  useDocumentMeta({
    title: 'Log in — payNEXT',
    description: 'Sign in to your payNEXT wallet to send money and track recent activity.',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setNotice('');
    if (!email.trim()) {
      setError('Please enter the email address linked to your wallet.');
      return;
    }
    if (!password) {
      setError('Please enter your password to sign in.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const user = await login({ email: email.trim().toLowerCase(), password });
      if (redirectTo === '/admin' && user.role !== 'admin') {
        navigate('/dashboard', { replace: true });
      } else {
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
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
            <label htmlFor="login-email" className="block text-body-sm font-medium text-ink">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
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
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-body-sm font-medium text-ink">
                Password
              </label>
              <button
                type="button"
                onClick={() =>
                  setNotice('Contact your administrator or support to reset your password.')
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

          <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
            {submitting ? 'Signing in...' : 'Continue'}
            <Icon
              name="arrow-right"
              size={18}
              className="transition-transform duration-fast group-hover:translate-x-0.5"
            />
          </Button>
        </form>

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
