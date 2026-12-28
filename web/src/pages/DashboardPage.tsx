import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { Button, ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Footer } from '../components/Footer';
import { Icon } from '../components/Icon';
import { Pill } from '../components/Pill';
import {
  ApiClientError,
  type Currency,
  type Merchant,
  type PaymentProvider,
  type PaymentRequest,
  type TransactionRecord,
  type Wallet,
  api,
} from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatBdt, formatUsd } from '../lib/fees';
import { useDocumentMeta } from '../lib/useDocumentMeta';

type ActivityFilter = 'all' | 'sent' | 'received';
type ActionPanel = 'none' | 'topup' | 'send' | 'withdraw' | 'request' | 'merchant';

const INCOMING_TYPES = new Set(['top_up', 'transfer_in', 'request_in', 'adjustment_credit']);
const OUTGOING_TYPES = new Set([
  'withdrawal',
  'transfer_out',
  'request_out',
  'merchant_payment',
  'adjustment_debit',
]);

function formatMoney(amount: number | string, currency: Currency) {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  return currency === 'BDT' ? formatBdt(safe, { alwaysShowDecimals: true }) : formatUsd(safe);
}

function formatTxLabel(type: string) {
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function relativeTime(iso: string) {
  const date = new Date(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString();
}

export function DashboardPage() {
  useDocumentMeta({
    title: 'Dashboard — payNEXT',
    description: 'Manage your live payNEXT wallets, transfers, payment requests, and activity.',
  });

  const navigate = useNavigate();
  const { user, hasRole, logout } = useAuth();

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [activeWalletId, setActiveWalletId] = useState<string>('');
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [panel, setPanel] = useState<ActionPanel>('none');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Action form fields
  const [amount, setAmount] = useState('');
  const [provider, setProvider] = useState<PaymentProvider>('mock');
  const [toWalletNumber, setToWalletNumber] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [note, setNote] = useState('');
  const [selectedMerchantId, setSelectedMerchantId] = useState('');

  const activeWallet = useMemo(
    () => wallets.find((w) => w.id === activeWalletId) || wallets[0] || null,
    [wallets, activeWalletId],
  );

  // A slower response for the previous currency must not replace the active history.
  const historyVersion = useRef(0);
  const loadHistory = useCallback(async (walletId: string) => {
    const version = ++historyVersion.current;
    setTransactions([]);
    const res = await api.history.list({ walletId, limit: 30 });
    if (historyVersion.current === version) setTransactions(res.data || []);
  }, []);

  const loadDashboard = useCallback(
    async (preferredWalletId?: string) => {
      setErrorMsg('');
      const [wRes, rRes, mRes] = await Promise.all([
        api.wallets.list(),
        api.paymentRequests.list(),
        api.merchants.list(),
      ]);
      const nextWallets = wRes.data || [];
      setWallets(nextWallets);
      setRequests(rRes.data || []);
      const activeMerchants = (mRes.data || []).filter((m) => m.status === 'active');
      setMerchants(activeMerchants);
      if (activeMerchants.length > 0 && !selectedMerchantId) {
        setSelectedMerchantId(activeMerchants[0].id);
      }

      const targetWallet =
        nextWallets.find((w) => w.id === (preferredWalletId || activeWalletId)) ||
        nextWallets[0] ||
        null;
      if (targetWallet) {
        setActiveWalletId(targetWallet.id);
        await loadHistory(targetWallet.id);
      } else {
        historyVersion.current++;
        setActiveWalletId('');
        setTransactions([]);
      }
    },
    [activeWalletId, loadHistory, selectedMerchantId],
  );

  useEffect(() => {
    let cancelled = false;
    loadDashboard()
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to load wallet data.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefresh = async (walletId?: string) => {
    setRefreshing(true);
    try {
      await loadDashboard(walletId);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Refresh failed.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSwitchCurrency = async (currency: Currency) => {
    setStatusMsg('');
    setErrorMsg('');
    const existing = wallets.find((w) => w.currency === currency && w.status !== 'closed');
    if (existing) {
      setActiveWalletId(existing.id);
      await loadHistory(existing.id).catch(() => setErrorMsg('Unable to load wallet history.'));
      return;
    }
    try {
      setSubmitting(true);
      const created = await api.wallets.create(currency);
      setStatusMsg(`Created new ${currency} wallet (${created.data.wallet_number}).`);
      await loadDashboard(created.data.id);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : `Could not create ${currency} wallet.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openPanel = (next: ActionPanel) => {
    setPanel((prev) => (prev === next ? 'none' : next));
    setAmount('');
    setNote('');
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleActionSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeWallet) return;
    setErrorMsg('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      if (panel === 'topup') {
        await api.wallets.topUp(activeWallet.id, {
          amount: amount.trim(),
          provider,
          description: note.trim() || undefined,
        });
        setStatusMsg(
          `Added ${formatMoney(amount, activeWallet.currency)} to ${activeWallet.wallet_number}.`,
        );
      } else if (panel === 'withdraw') {
        await api.wallets.withdraw(activeWallet.id, {
          amount: amount.trim(),
          provider,
          description: note.trim() || undefined,
        });
        setStatusMsg(
          `Withdrew ${formatMoney(amount, activeWallet.currency)} from ${activeWallet.wallet_number}.`,
        );
      } else if (panel === 'send') {
        await api.transfers.send({
          fromWalletId: activeWallet.id,
          toWalletNumber: toWalletNumber.trim().toUpperCase(),
          amount: amount.trim(),
          note: note.trim() || undefined,
        });
        setStatusMsg(
          `Sent ${formatMoney(amount, activeWallet.currency)} to ${toWalletNumber.trim().toUpperCase()}.`,
        );
        setToWalletNumber('');
      } else if (panel === 'request') {
        await api.paymentRequests.create({
          requesterWalletId: activeWallet.id,
          payerEmail: payerEmail.trim().toLowerCase(),
          amount: amount.trim(),
          note: note.trim() || undefined,
        });
        setStatusMsg(
          `Requested ${formatMoney(amount, activeWallet.currency)} from ${payerEmail.trim().toLowerCase()}.`,
        );
        setPayerEmail('');
      } else if (panel === 'merchant') {
        await api.merchants.pay({
          merchantId: selectedMerchantId,
          fromWalletId: activeWallet.id,
          amount: amount.trim(),
        });
        const m = merchants.find((item) => item.id === selectedMerchantId);
        setStatusMsg(
          `Paid ${formatMoney(amount, activeWallet.currency)} to ${m?.name || 'merchant'}.`,
        );
      }
      setAmount('');
      setNote('');
      setPanel('none');
      await loadDashboard(activeWallet.id);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestDecision = async (
    reqItem: PaymentRequest,
    decision: 'approve' | 'decline' | 'cancel',
  ) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (decision === 'approve') {
        const payWallet = wallets.find(
          (w) => w.currency === reqItem.currency && w.status === 'active',
        );
        if (!payWallet) {
          setErrorMsg(`Create a ${reqItem.currency} wallet first to pay this request.`);
          return;
        }
        await api.paymentRequests.approve(reqItem.id, payWallet.id);
        setStatusMsg(`Paid request for ${formatMoney(reqItem.amount, reqItem.currency)}.`);
      } else if (decision === 'decline') {
        await api.paymentRequests.decline(reqItem.id);
        setStatusMsg('Payment request declined.');
      } else {
        await api.paymentRequests.cancel(reqItem.id);
        setStatusMsg('Payment request cancelled.');
      }
      await loadDashboard(activeWallet?.id);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Could not update payment request.',
      );
    }
  };

  const handleCopyWalletNumber = async () => {
    if (!activeWallet) return;
    try {
      await navigator.clipboard.writeText(activeWallet.wallet_number);
      setStatusMsg(`Copied ${activeWallet.wallet_number}.`);
    } catch {
      setStatusMsg(`Wallet number: ${activeWallet.wallet_number}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const visibleTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (filter === 'all') return true;
      if (filter === 'received') return INCOMING_TYPES.has(tx.type);
      return OUTGOING_TYPES.has(tx.type);
    });
  }, [transactions, filter]);

  const weeklySpend = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const totals = days.map((day) => ({ day, amount: 0 }));
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const tx of transactions) {
      if (!OUTGOING_TYPES.has(tx.type)) continue;
      const t = new Date(tx.created_at);
      if (t.getTime() < cutoff) continue;
      totals[t.getDay()].amount += Number(tx.amount) || 0;
    }
    const max = Math.max(0, ...totals.map((d) => d.amount));
    const total = totals.reduce((s, d) => s + d.amount, 0);
    return { totals, max, total };
  }, [transactions]);

  const initials = (user?.full_name || user?.email || 'U')
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-space-2 px-space-4 py-space-2 sm:px-space-6 lg:px-space-8">
          <div className="flex items-center gap-space-4">
            <Link to="/" aria-label="payNEXT home" className="rounded-button">
              <BrandLogo size="sm" />
            </Link>
            <div className="hidden h-5 w-px bg-hairline sm:block" aria-hidden="true" />
            <p className="hidden break-all text-body-sm font-medium text-ink-secondary sm:block">
              Signed in as <span className="text-ink">{user?.full_name || user?.email}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-2 sm:gap-space-3">
            <Pill variant={user?.is_verified ? 'success' : 'neutral'}>
              {user?.is_verified ? 'Verified' : 'Unverified'}
            </Pill>
            <Pill
              variant={
                user?.role === 'admin' ? 'brand' : user?.role === 'merchant' ? 'success' : 'neutral'
              }
            >
              {(user?.role || 'user').toUpperCase()}
            </Pill>
            {hasRole('admin') && (
              <ButtonLink to="/admin" variant="secondary" size="sm">
                Admin
              </ButtonLink>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              Log out
            </Button>
            <span
              aria-hidden="true"
              className="hidden h-9 w-9 items-center justify-center rounded-pill bg-brand-tint text-caption font-semibold text-brand-button sm:inline-flex"
            >
              {initials}
            </span>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-space-4 py-space-8 sm:px-space-6 lg:px-space-8"
      >
        <div className="mb-space-6 flex flex-wrap items-center justify-between gap-space-3">
          <div>
            <h1 className="text-h1-auth font-bold text-ink">Wallet overview</h1>
            <p className="mt-1 text-body-sm text-ink-secondary">
              {user?.email} &middot;{' '}
              <button
                type="button"
                onClick={() => handleRefresh()}
                className="font-medium text-brand-button hover:text-brand-hover"
              >
                {refreshing ? 'Refreshing...' : 'Refresh live data'}
              </button>
            </p>
          </div>
          {activeWallet && (
            <button
              type="button"
              onClick={handleCopyWalletNumber}
              className="inline-flex items-center gap-2 rounded-pill border border-brand-border bg-brand-tint px-space-4 py-1.5 text-caption font-semibold tabular-nums text-brand-button hover:bg-canvas"
            >
              {activeWallet.wallet_number}
              <span className="text-ink-muted">Copy</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="mb-space-5 rounded-button border border-error bg-canvas px-space-4 py-space-3 text-body-sm text-ink"
          >
            {errorMsg}
          </p>
        )}

        {statusMsg && (
          <p
            role="status"
            aria-live="polite"
            className="mb-space-5 rounded-button border border-brand-border bg-brand-tint px-space-4 py-space-3 text-body-sm text-ink"
          >
            {statusMsg}
          </p>
        )}

        {loading ? (
          <Card className="p-space-10 text-center text-body-sm text-ink-secondary">
            Loading your wallets from PostgreSQL...
          </Card>
        ) : (
          <div className="grid gap-space-6 lg:grid-cols-12">
            {/* Left main column */}
            <div className="space-y-space-6 lg:col-span-8">
              <Card className="p-space-6 sm:p-space-8">
                <div className="flex flex-wrap items-start justify-between gap-space-4">
                  <div>
                    <p className="text-body-sm font-medium text-ink-secondary">
                      Available balance {activeWallet ? `(${activeWallet.currency})` : ''}
                    </p>
                    <p
                      data-testid="dashboard-balance"
                      className="mt-space-2 text-display font-bold tabular-nums text-ink"
                    >
                      {activeWallet
                        ? formatMoney(activeWallet.balance, activeWallet.currency)
                        : '—'}
                    </p>
                    {activeWallet && activeWallet.status !== 'active' && (
                      <div className="mt-space-2">
                        <Pill variant="error">Wallet {activeWallet.status}</Pill>
                      </div>
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label="Wallet currency"
                    className="inline-flex rounded-pill border border-hairline bg-surface p-1"
                  >
                    {(['USD', 'BDT'] as const).map((code) => {
                      const hasWallet = wallets.some((w) => w.currency === code);
                      const isActive = activeWallet?.currency === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => handleSwitchCurrency(code)}
                          disabled={submitting}
                          className={`rounded-pill px-space-3 py-1 text-caption font-semibold transition-colors duration-fast ${
                            isActive
                              ? 'bg-brand-button text-canvas'
                              : 'text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {hasWallet ? code : `+ ${code}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-space-6 flex flex-wrap items-center justify-between gap-space-4 border-t border-hairline pt-space-6">
                  <div className="flex flex-wrap items-center gap-space-4 sm:gap-space-6">
                    {(
                      [
                        { id: 'send', label: 'Send', icon: 'send' },
                        { id: 'request', label: 'Request', icon: 'request' },
                        { id: 'merchant', label: 'Pay Merchant', icon: 'store' },
                        { id: 'withdraw', label: 'Withdraw', icon: 'arrow-up-right' },
                      ] as const
                    ).map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => openPanel(action.id)}
                        className="group flex flex-col items-center gap-space-2 rounded-button"
                      >
                        <span
                          className={`flex h-12 w-12 items-center justify-center rounded-pill transition-colors duration-fast ${
                            panel === action.id
                              ? 'bg-brand-button text-canvas'
                              : 'bg-brand-tint text-brand-primary group-hover:bg-brand-button group-hover:text-canvas'
                          }`}
                        >
                          <Icon name={action.icon} size={20} />
                        </span>
                        <span className="text-caption font-semibold text-ink">{action.label}</span>
                      </button>
                    ))}
                  </div>

                  <Button variant="primary" onClick={() => openPanel('topup')}>
                    <Icon name="plus" size={16} />
                    Add money
                  </Button>
                </div>

                {panel !== 'none' && activeWallet && (
                  <form
                    onSubmit={handleActionSubmit}
                    className="mt-space-6 space-y-space-4 rounded-button border border-brand-border bg-surface p-space-5"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-body-sm font-semibold text-ink">
                        {panel === 'topup' && `Add money to ${activeWallet.currency} wallet`}
                        {panel === 'withdraw' && `Withdraw from ${activeWallet.currency} wallet`}
                        {panel === 'send' && 'Send money to wallet number'}
                        {panel === 'request' && 'Request money from user'}
                        {panel === 'merchant' && 'Pay a merchant'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setPanel('none')}
                        className="text-caption font-medium text-ink-muted hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>

                    {panel === 'topup' && user && user.is_verified === false && (
                      <p
                        role="alert"
                        className="rounded-button border border-warning bg-canvas px-space-3 py-space-2 text-caption text-ink"
                      >
                        Account not verified. Complete verification to add money. An administrator
                        must verify your account before top-ups are allowed.
                      </p>
                    )}

                    {panel === 'send' && (
                      <div>
                        <label
                          htmlFor="tx-recipient"
                          className="block text-caption font-medium text-ink"
                        >
                          Recipient wallet number
                        </label>
                        <input
                          id="tx-recipient"
                          required
                          value={toWalletNumber}
                          onChange={(e) => setToWalletNumber(e.target.value)}
                          placeholder="PAYNX-123456"
                          className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                        />
                      </div>
                    )}

                    {panel === 'request' && (
                      <div>
                        <label
                          htmlFor="tx-payer"
                          className="block text-caption font-medium text-ink"
                        >
                          Payer email
                        </label>
                        <input
                          id="tx-payer"
                          type="email"
                          required
                          value={payerEmail}
                          onChange={(e) => setPayerEmail(e.target.value)}
                          placeholder="friend@paynext.local"
                          className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                        />
                      </div>
                    )}

                    {panel === 'merchant' && (
                      <div>
                        <label
                          htmlFor="tx-merchant"
                          className="block text-caption font-medium text-ink"
                        >
                          Merchant
                        </label>
                        <select
                          id="tx-merchant"
                          required
                          value={selectedMerchantId}
                          onChange={(e) => setSelectedMerchantId(e.target.value)}
                          className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                        >
                          {merchants.length === 0 && <option value="">No active merchants</option>}
                          {merchants.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {(panel === 'topup' || panel === 'withdraw') && (
                      <div>
                        <label
                          htmlFor="tx-provider"
                          className="block text-caption font-medium text-ink"
                        >
                          Provider
                        </label>
                        <select
                          id="tx-provider"
                          value={provider}
                          onChange={(e) => setProvider(e.target.value as PaymentProvider)}
                          className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                        >
                          <option value="mock">Instant Demo Rail (mock)</option>
                          <option value="bank_transfer">Bank Transfer</option>
                          <option value="card">Card</option>
                        </select>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="tx-amount"
                        className="block text-caption font-medium text-ink"
                      >
                        Amount ({activeWallet.currency})
                      </label>
                      <input
                        id="tx-amount"
                        type="text"
                        inputMode="decimal"
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="25.00"
                        className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm tabular-nums"
                      />
                    </div>

                    {(panel === 'topup' ||
                      panel === 'withdraw' ||
                      panel === 'send' ||
                      panel === 'request') && (
                      <div>
                        <label
                          htmlFor="tx-note"
                          className="block text-caption font-medium text-ink"
                        >
                          Note / description <span className="text-ink-muted">(optional)</span>
                        </label>
                        <input
                          id="tx-note"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Dinner split, invoice #12..."
                          className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                        />
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      disabled={submitting || (panel === 'merchant' && !selectedMerchantId)}
                    >
                      {submitting ? 'Processing...' : 'Confirm'}
                    </Button>
                  </form>
                )}
              </Card>

              {/* Recent activity */}
              <Card className="p-space-6">
                <div className="flex flex-wrap items-center justify-between gap-space-4">
                  <h2 className="text-h3-card font-semibold text-ink">Recent activity</h2>
                  <div
                    role="group"
                    aria-label="Filter transactions"
                    className="inline-flex gap-space-2"
                  >
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'sent', label: 'Sent' },
                        { id: 'received', label: 'Received' },
                      ] as const
                    ).map((chip) => {
                      const active = filter === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFilter(chip.id)}
                          className={`rounded-pill px-space-3 py-1 text-caption font-semibold transition-colors duration-fast ${
                            active
                              ? 'bg-brand-button text-canvas'
                              : 'border border-hairline bg-surface text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {visibleTransactions.length === 0 ? (
                  <div className="mt-space-6 rounded-button border border-dashed border-hairline bg-surface px-space-6 py-space-12 text-center">
                    <p className="text-body-sm font-medium text-ink">
                      No transactions match this filter yet.
                    </p>
                    <div className="mt-space-4">
                      <Button variant="primary" size="sm" onClick={() => openPanel('topup')}>
                        Add money to get started
                      </Button>
                    </div>
                  </div>
                ) : (
                  <ul className="mt-space-5 divide-y divide-hairline">
                    {visibleTransactions.map((tx, index) => {
                      const isPositive = INCOMING_TYPES.has(tx.type);
                      return (
                        <li
                          key={tx.id}
                          style={{ animationDelay: `${index * 40}ms` }}
                          className="animate-row-in flex items-center justify-between gap-space-4 py-space-4"
                        >
                          <div className="flex min-w-0 items-center gap-space-3">
                            <span
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-pill ${
                                isPositive
                                  ? 'bg-surface text-success'
                                  : 'bg-brand-tint text-brand-primary'
                              }`}
                            >
                              <Icon
                                name={isPositive ? 'arrow-down-left' : 'arrow-up-right'}
                                size={18}
                              />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-body-sm font-semibold text-ink">
                                {formatTxLabel(tx.type)}
                              </p>
                              <p className="truncate text-caption text-ink-muted">
                                {tx.description ||
                                  tx.counterparty_wallet_number ||
                                  'payNEXT ledger'}{' '}
                                &middot; {relativeTime(tx.created_at)}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span
                              className={`text-body-sm font-semibold tabular-nums ${
                                isPositive ? 'text-success-text' : 'text-ink'
                              }`}
                            >
                              {isPositive ? '+' : '-'}
                              {formatMoney(
                                tx.amount,
                                tx.currency || activeWallet?.currency || 'USD',
                              )}
                            </span>
                            {tx.balance_after !== undefined && (
                              <span className="text-caption tabular-nums text-ink-muted">
                                Bal:{' '}
                                {formatMoney(
                                  tx.balance_after,
                                  tx.currency || activeWallet?.currency || 'USD',
                                )}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>

            {/* Right column */}
            <div className="space-y-space-6 lg:col-span-4">
              <Card className="p-space-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-h3-card font-semibold text-ink">Spending insight</h2>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-button bg-brand-tint text-brand-primary">
                    <Icon name="chart" size={18} />
                  </span>
                </div>

                <p className="mt-space-4 text-h1-auth font-bold tabular-nums text-ink">
                  {activeWallet ? formatMoney(weeklySpend.total, activeWallet.currency) : '—'}
                </p>
                <p className="mt-1 text-caption text-ink-muted">
                  Total outgoing in the last 7 days
                </p>

                <div
                  role="img"
                  aria-label="Weekly spending bar chart"
                  className="mt-space-6 flex h-36 items-end gap-space-2 border-b border-hairline pb-space-3"
                >
                  {weeklySpend.totals.map((item) => {
                    const pct =
                      weeklySpend.max > 0
                        ? Math.max(8, Math.round((item.amount / weeklySpend.max) * 100))
                        : 8;
                    const isPeak = weeklySpend.max > 0 && item.amount === weeklySpend.max;
                    return (
                      <div key={item.day} className="flex flex-1 flex-col items-center gap-space-2">
                        <div className="flex h-24 w-full items-end">
                          <span
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-md ${
                              isPeak ? 'bg-brand-button' : 'bg-brand-primary/50'
                            }`}
                          />
                        </div>
                        <span
                          className={`text-caption ${
                            isPeak ? 'font-semibold text-ink' : 'text-ink-muted'
                          }`}
                        >
                          {item.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Payment requests */}
              <Card className="p-space-6">
                <h2 className="text-h3-card font-semibold text-ink">Payment requests</h2>
                {requests.length === 0 ? (
                  <p className="mt-space-3 text-body-sm text-ink-muted">No pending requests.</p>
                ) : (
                  <ul className="mt-space-4 space-y-space-3">
                    {requests.slice(0, 6).map((reqItem) => {
                      const isRequester = reqItem.requester_user_id === user?.id;
                      return (
                        <li
                          key={reqItem.id}
                          className="rounded-button border border-hairline bg-surface p-space-3 text-body-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-ink">
                              {formatMoney(reqItem.amount, reqItem.currency)}
                            </span>
                            <Pill variant={reqItem.status === 'paid' ? 'success' : 'neutral'}>
                              {reqItem.status}
                            </Pill>
                          </div>
                          <p className="mt-1 truncate text-caption text-ink-muted">
                            {isRequester
                              ? `To: ${reqItem.payer_email}`
                              : `From: ${reqItem.requester_wallet_number || reqItem.requester_email || 'payNEXT user'}`}
                          </p>
                          {reqItem.status === 'pending' && (
                            <div className="mt-space-2 flex gap-space-2">
                              {isRequester ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRequestDecision(reqItem, 'cancel')}
                                >
                                  Cancel
                                </Button>
                              ) : (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => handleRequestDecision(reqItem, 'approve')}
                                  >
                                    Pay
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleRequestDecision(reqItem, 'decline')}
                                  >
                                    Decline
                                  </Button>
                                </>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              {/* RBAC role-gated callouts */}
              {hasRole('merchant', 'admin') && (
                <Card variant="tint" className="p-space-6">
                  <p className="text-body-sm font-semibold text-ink">Merchant access enabled</p>
                  <p className="mt-space-1 text-caption text-ink-secondary">
                    Role: <strong>{user?.role}</strong>. Active merchants available:{' '}
                    {merchants.length}.
                  </p>
                </Card>
              )}

              {hasRole('admin') && (
                <Card className="p-space-6">
                  <p className="text-body-sm font-semibold text-ink">Administrator console</p>
                  <p className="mt-space-1 text-caption text-ink-secondary">
                    Manage user roles, suspensions, wallet freezes, merchants, and audit logs.
                  </p>
                  <div className="mt-space-4">
                    <ButtonLink to="/admin" variant="primary" size="sm">
                      Open Admin Console
                    </ButtonLink>
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
