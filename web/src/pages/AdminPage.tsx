import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Layout } from '../components/Layout';
import { Pill } from '../components/Pill';
import {
  ApiClientError,
  type AuditLogEntry,
  type AuthUser,
  type Merchant,
  type UserRole,
  api,
} from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentMeta } from '../lib/useDocumentMeta';

type AdminTab = 'users' | 'admins' | 'wallets' | 'merchants' | 'audit';

export function AdminPage() {
  useDocumentMeta({
    title: 'Admin Console — payNEXT',
    description: 'Manage users, roles, wallets, merchants, and the append-only audit log.',
  });

  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [actionFilter, setActionFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [fromFilter, setFromFilter] = useState('');
  const [toFilter, setToFilter] = useState('');

  // Add-admin form
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);

  // Wallet form
  const [walletId, setWalletId] = useState('');
  const [walletReason, setWalletReason] = useState('');
  const [adjustDirection, setAdjustDirection] = useState<'credit' | 'debit'>('credit');
  const [adjustAmount, setAdjustAmount] = useState('');

  // Merchant form
  const [newMerchantName, setNewMerchantName] = useState('');

  const loadAll = useCallback(async () => {
    setErrorMsg('');
    const [uRes, mRes, aRes] = await Promise.all([
      api.admin.listUsers(100, 0),
      api.merchants.list(),
      api.admin.auditLog({
        limit: 50,
        action: actionFilter.trim() || undefined,
        actor_id: actorFilter.trim() || undefined,
        from: fromFilter || undefined,
        to: toFilter || undefined,
      }),
    ]);
    setUsers(uRes.data || []);
    setMerchants(mRes.data || []);
    setAuditEntries(aRes.data || []);
  }, [actionFilter, actorFilter, fromFilter, toFilter]);

  useEffect(() => {
    let cancelled = false;
    loadAll()
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load admin data.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.admin.changeRole(userId, role);
      setStatusMsg(`Updated role to ${role}. User must sign in again.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Role update failed.');
    }
  };

  const handleSuspendUser = async (userId: string) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.admin.suspendUser(userId, 'Suspended by administrator');
      setStatusMsg('User suspended and active sessions revoked.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Suspend failed.');
    }
  };

  const handleToggleUserFreeze = async (user: AuthUser) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (user.is_frozen) {
        await api.admin.unfreezeUser(user.id, 'Unfrozen by administrator');
        setStatusMsg(`Unfroze ${user.email} and restored wallets.`);
      } else {
        await api.admin.freezeUser(user.id, 'Frozen by administrator');
        setStatusMsg(`Froze ${user.email} and all active wallets.`);
      }
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Freeze update failed.');
    }
  };

  const handleVerifyUser = async (user: AuthUser) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.admin.verifyUser(user.id);
      setStatusMsg(`Verified ${user.email}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Verification failed.');
    }
  };

  const handleCreateAdmin = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.admin.createAdmin({
        name: adminName.trim(),
        email: adminEmail.trim().toLowerCase(),
        password: adminPassword,
      });
      setStatusMsg(`Created admin ${adminEmail.trim().toLowerCase()}.`);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to create admin.');
    }
  };

  const handleDemoteAdmin = async (user: AuthUser) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.admin.demoteAdmin(user.id);
      setStatusMsg(`Demoted ${user.email} to user.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to demote admin.');
    }
  };

  const handleWalletFreeze = async (action: 'freeze' | 'unfreeze') => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (action === 'freeze') {
        await api.admin.freezeWallet(walletId.trim(), walletReason.trim());
        setStatusMsg(`Wallet ${walletId.trim()} frozen.`);
      } else {
        await api.admin.unfreezeWallet(walletId.trim(), walletReason.trim());
        setStatusMsg(`Wallet ${walletId.trim()} unfrozen.`);
      }
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : `Wallet ${action} failed.`);
    }
  };

  const handleAdjustBalance = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.admin.adjustBalance(walletId.trim(), {
        direction: adjustDirection,
        amount: adjustAmount.trim(),
        reason: walletReason.trim(),
      });
      setStatusMsg(`Applied ${adjustDirection} of ${adjustAmount.trim()} to ${walletId.trim()}.`);
      setAdjustAmount('');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Balance adjustment failed.');
    }
  };

  const handleCreateMerchant = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.merchants.create(newMerchantName.trim());
      setStatusMsg(`Created merchant "${newMerchantName.trim()}".`);
      setNewMerchantName('');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Merchant creation failed.');
    }
  };

  const handleToggleMerchant = async (merchant: Merchant) => {
    setErrorMsg('');
    setStatusMsg('');
    const nextStatus = merchant.status === 'active' ? 'suspended' : 'active';
    try {
      await api.merchants.update(merchant.id, { name: merchant.name, status: nextStatus });
      setStatusMsg(`Updated ${merchant.name} -> ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Merchant update failed.');
    }
  };

  return (
    <Layout>
      <section className="mx-auto max-w-6xl px-space-4 py-space-10 sm:px-space-6 lg:px-space-8">
        <div className="mb-space-6 flex flex-wrap items-center justify-between gap-space-4">
          <div>
            <Pill variant="brand">RBAC: admin only</Pill>
            <h1 className="mt-space-2 text-h1-auth font-bold text-ink">Admin Console</h1>
            <p className="mt-1 text-body-sm text-ink-secondary">
              Signed in as {currentUser?.email} &middot; all actions are written to the append-only
              audit log.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => loadAll().catch(() => {})}>
            Refresh
          </Button>
        </div>

        <div
          role="tablist"
          aria-label="Admin sections"
          className="mb-space-6 flex flex-wrap gap-space-2"
        >
          {(
            [
              { id: 'users', label: `Users (${users.length})` },
              { id: 'admins', label: 'Add Admin' },
              { id: 'wallets', label: 'Wallet Controls' },
              { id: 'merchants', label: `Merchants (${merchants.length})` },
              { id: 'audit', label: `Audit Log (${auditEntries.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-pill px-space-4 py-space-2 text-body-sm font-semibold transition-colors duration-fast ${
                tab === item.id
                  ? 'bg-brand-button text-canvas'
                  : 'border border-hairline bg-canvas text-ink-secondary hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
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
            className="mb-space-5 rounded-button border border-brand-border bg-brand-tint px-space-4 py-space-3 text-body-sm text-ink"
          >
            {statusMsg}
          </p>
        )}

        {loading ? (
          <Card className="p-space-8 text-center text-body-sm text-ink-secondary">
            Loading admin data...
          </Card>
        ) : (
          <>
            {tab === 'users' && (
              <Card className="overflow-x-auto p-space-6">
                <table className="w-full min-w-[780px] text-left text-body-sm">
                  <thead className="border-b border-hairline text-caption text-ink-muted">
                    <tr>
                      <th className="py-space-2 pr-space-4">Name</th>
                      <th className="py-space-2 pr-space-4">Email</th>
                      <th className="py-space-2 pr-space-4">Role</th>
                      <th className="py-space-2 pr-space-4">Verified</th>
                      <th className="py-space-2 pr-space-4">Balance</th>
                      <th className="py-space-2 pr-space-4">Status</th>
                      <th className="py-space-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {users.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      return (
                        <tr key={u.id}>
                          <td className="py-space-3 pr-space-4 font-medium text-ink">
                            {u.full_name}
                          </td>
                          <td className="py-space-3 pr-space-4 text-ink-secondary">{u.email}</td>
                          <td className="py-space-3 pr-space-4">
                            <select
                              aria-label={`Role for ${u.email}`}
                              disabled={isSelf}
                              value={u.role}
                              onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                              className="rounded-button border border-hairline bg-canvas px-2 py-1 text-caption font-medium"
                            >
                              <option value="user">user</option>
                              <option value="merchant">merchant</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                          <td className="py-space-3 pr-space-4">
                            <Pill variant={u.is_verified ? 'success' : 'neutral'}>
                              {u.is_verified ? 'Verified' : 'Unverified'}
                            </Pill>
                          </td>
                          <td className="py-space-3 pr-space-4 font-medium tabular-nums text-ink">
                            {u.wallets?.length
                              ? u.wallets.map((wallet) => (
                                  <div key={wallet.id}>{wallet.currency} {wallet.balance}</div>
                                ))
                              : u.balance ?? '0.00'}
                          </td>
                          <td className="py-space-3 pr-space-4">
                            <Pill
                              variant={u.is_frozen || u.status !== 'active' ? 'error' : 'success'}
                            >
                              {u.is_frozen ? 'frozen' : u.status}
                            </Pill>
                          </td>
                          <td className="flex flex-wrap gap-1 py-space-3">
                            {!u.is_verified && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleVerifyUser(u)}
                              >
                                Verify
                              </Button>
                            )}
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isSelf}
                              onClick={() => handleToggleUserFreeze(u)}
                            >
                              {u.is_frozen ? 'Unfreeze' : 'Freeze'}
                            </Button>
                            {u.role === 'admin' && !isSelf && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDemoteAdmin(u)}
                              >
                                Demote
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={isSelf || u.status !== 'active'}
                              onClick={() => handleSuspendUser(u.id)}
                            >
                              Suspend
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            )}

            {tab === 'admins' && (
              <Card className="p-space-6">
                <form onSubmit={handleCreateAdmin} className="max-w-lg space-y-space-4">
                  <h2 className="text-body font-semibold text-ink">Create new admin</h2>
                  <div>
                    <label
                      htmlFor="new-admin-name"
                      className="block text-caption font-medium text-ink"
                    >
                      Full name
                    </label>
                    <input
                      id="new-admin-name"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-admin-email"
                      className="block text-caption font-medium text-ink"
                    >
                      Email
                    </label>
                    <input
                      id="new-admin-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-admin-password"
                      className="block text-caption font-medium text-ink"
                    >
                      Password (8+ chars, letter and number)
                    </label>
                    <input
                      id="new-admin-password"
                      type="password"
                      required
                      minLength={8}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    Create admin
                  </Button>
                </form>
              </Card>
            )}

            {tab === 'wallets' && (
              <Card className="p-space-6">
                <form onSubmit={handleAdjustBalance} className="max-w-lg space-y-space-4">
                  <div>
                    <label
                      htmlFor="admin-wallet-id"
                      className="block text-caption font-medium text-ink"
                    >
                      Wallet UUID
                    </label>
                    <input
                      id="admin-wallet-id"
                      required
                      value={walletId}
                      onChange={(e) => setWalletId(e.target.value)}
                      placeholder="UUID from wallets table"
                      className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-wallet-reason"
                      className="block text-caption font-medium text-ink"
                    >
                      Reason (required, min 3 chars)
                    </label>
                    <input
                      id="admin-wallet-reason"
                      required
                      minLength={3}
                      value={walletReason}
                      onChange={(e) => setWalletReason(e.target.value)}
                      placeholder="Manual review, chargeback, fraud check..."
                      className="mt-1 block w-full rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    />
                  </div>
                  <div className="flex flex-wrap gap-space-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleWalletFreeze('freeze')}
                    >
                      Freeze wallet
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleWalletFreeze('unfreeze')}
                    >
                      Unfreeze wallet
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-space-3 border-t border-hairline pt-space-4">
                    <select
                      aria-label="Adjustment direction"
                      value={adjustDirection}
                      onChange={(e) => setAdjustDirection(e.target.value as 'credit' | 'debit')}
                      className="rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    >
                      <option value="credit">Credit</option>
                      <option value="debit">Debit</option>
                    </select>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      placeholder="Amount (e.g. 10.00)"
                      className="rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm tabular-nums"
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    Apply audited adjustment
                  </Button>
                </form>
              </Card>
            )}

            {tab === 'merchants' && (
              <div className="space-y-space-6">
                <Card className="p-space-6">
                  <form onSubmit={handleCreateMerchant} className="flex flex-wrap gap-space-3">
                    <input
                      required
                      value={newMerchantName}
                      onChange={(e) => setNewMerchantName(e.target.value)}
                      placeholder="New merchant name"
                      className="flex-1 rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                    />
                    <Button type="submit" variant="primary" size="sm">
                      Add merchant
                    </Button>
                  </form>
                </Card>

                <Card className="p-space-6">
                  <ul className="divide-y divide-hairline">
                    {merchants.map((m) => (
                      <li
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-space-3 py-space-3"
                      >
                        <div>
                          <p className="text-body-sm font-semibold text-ink">{m.name}</p>
                          <p className="text-caption text-ink-muted">{m.id}</p>
                        </div>
                        <div className="flex items-center gap-space-2">
                          <Pill variant={m.status === 'active' ? 'success' : 'neutral'}>
                            {m.status}
                          </Pill>
                          {m.status !== 'deleted' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleToggleMerchant(m)}
                            >
                              {m.status === 'active' ? 'Suspend' : 'Activate'}
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            )}

            {tab === 'audit' && (
              <Card className="p-space-6">
                <div className="mb-space-4 grid gap-space-3 sm:grid-cols-2 lg:grid-cols-5">
                  <input
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value)}
                    placeholder="Action (e.g. user_verify)"
                    className="rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                  />
                  <input
                    value={actorFilter}
                    onChange={(e) => setActorFilter(e.target.value)}
                    placeholder="Actor UUID"
                    className="rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                  />
                  <input
                    type="date"
                    aria-label="Start date"
                    value={fromFilter}
                    onChange={(e) => setFromFilter(e.target.value)}
                    className="rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                  />
                  <input
                    type="date"
                    aria-label="End date"
                    value={toFilter}
                    onChange={(e) => setToFilter(e.target.value)}
                    className="rounded-button border border-hairline bg-canvas px-space-3 py-space-2 text-body-sm"
                  />
                  <Button variant="secondary" size="sm" onClick={() => loadAll().catch(() => {})}>
                    Apply filters
                  </Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-caption">
                    <thead className="border-b border-hairline text-ink-muted">
                      <tr>
                        <th className="py-2 pr-4">Time</th>
                        <th className="py-2 pr-4">Action</th>
                        <th className="py-2 pr-4">Entity</th>
                        <th className="py-2">Metadata</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {auditEntries.map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-2 pr-4 whitespace-nowrap text-ink-muted">
                            {new Date(entry.created_at).toLocaleString()}
                          </td>
                          <td className="py-2 pr-4 font-semibold text-ink">{entry.action}</td>
                          <td className="py-2 pr-4 text-ink-secondary">
                            {entry.entity_type || '—'}{' '}
                            {entry.entity_id ? `(${entry.entity_id.slice(0, 8)}...)` : ''}
                          </td>
                          <td className="py-2 font-mono text-ink-muted">
                            {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </section>
    </Layout>
  );
}
