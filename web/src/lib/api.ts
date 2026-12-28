export type UserRole = 'user' | 'merchant' | 'admin';
export type Currency = 'USD' | 'BDT';
export type PaymentProvider = 'mock' | 'bank_transfer' | 'card';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  status: string;
  is_verified?: boolean;
  is_frozen?: boolean;
  balance?: string | null;
  wallets?: Pick<Wallet, 'id' | 'wallet_number' | 'currency' | 'balance' | 'status'>[];
  created_at?: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  wallet_number: string;
  currency: Currency;
  balance: string;
  status: string;
  created_at?: string;
}

export interface TransactionRecord {
  id: string;
  wallet_id: string;
  type: string;
  amount: string;
  balance_after?: string;
  currency: Currency;
  description?: string | null;
  counterparty_wallet_number?: string | null;
  created_at: string;
}

export interface PaymentRequest {
  id: string;
  requester_wallet_id: string;
  requester_user_id: string;
  requester_wallet_number?: string;
  requester_email?: string;
  payer_email: string;
  amount: string;
  currency: Currency;
  note?: string | null;
  status: 'pending' | 'paid' | 'declined' | 'cancelled';
  created_at: string;
}

export interface Merchant {
  id: string;
  name: string;
  status: string;
  created_at?: string;
}

export interface AuditLogEntry {
  id: string;
  actor_user_id?: string | null;
  actor_email?: string | null;
  action: string;
  entity_type?: string | null;
  entity_id?: string | null;
  metadata?: Record<string, unknown> | null;
  ip_address?: string | null;
  created_at: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  total?: number;
  limit?: number;
  offset?: number;
  walletId?: string;
  data: T;
  error?: string;
  details?: { field?: string; message?: string }[];
  requestId?: string;
}

export class ApiClientError extends Error {
  status: number;
  details?: { field?: string; message?: string }[];
  requestId?: string;

  constructor(
    message: string,
    status: number,
    details?: { field?: string; message?: string }[],
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }
}

const API_BASE = '/api/v1';

let accessToken: string | null = null;
type Session = { user: AuthUser; token: string };
let refreshPromise: Promise<ApiEnvelope<Session>> | null = null;
const pendingPayments = new Map<string, string>();
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  if (!token) pendingPayments.clear();
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `paynext-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

async function parseJsonSafe<T>(res: Response): Promise<ApiEnvelope<T> | null> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as ApiEnvelope<T>;
  } catch {
    return null;
  }
}

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = request<Session>('/auth/refresh', { method: 'POST', auth: false })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  idempotent?: boolean;
  idempotencyKey?: string;
  auth?: boolean;
  retryOn401?: boolean;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const {
    method = 'GET',
    body,
    idempotent = false,
    idempotencyKey,
    auth = true,
    retryOn401 = true,
  } = opts;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  // Keep the key through uncertain outcomes so a retry cannot double-post a payment.
  const serialized = body === undefined ? undefined : JSON.stringify(body);
  const operation = idempotent ? JSON.stringify([method, path, serialized]) : null;
  if (operation) {
    const key = idempotencyKey || pendingPayments.get(operation) || createIdempotencyKey();
    pendingPayments.set(operation, key);
    headers['Idempotency-Key'] = key;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: serialized,
  });

  if (res.status === 401 && auth && retryOn401) {
    const session = await refreshSession().catch(() => null);
    if (session?.data?.token) {
      setAccessToken(session.data.token);
      return request<T>(path, { ...opts, idempotencyKey: headers['Idempotency-Key'], retryOn401: false });
    }
    onUnauthorized?.();
  }

  const payload = await parseJsonSafe<T>(res);
  const definitive = res.ok
    ? payload?.success === true
    : res.status < 500 && !res.headers.has('Retry-After') && res.status !== 408 && res.status !== 401;
  if (operation && definitive && pendingPayments.get(operation) === headers['Idempotency-Key']) {
    pendingPayments.delete(operation);
  }
  if (!res.ok) {
    const detailMsg = payload?.details?.[0]?.message;
    const message = detailMsg || payload?.error || `Request failed with status ${res.status}`;
    throw new ApiClientError(message, res.status, payload?.details, payload?.requestId);
  }

  if (!payload?.success) throw new ApiClientError('Invalid API response', res.status);
  return payload;
}

export const api = {
  auth: {
    register(input: { email: string; password: string; fullName: string; phone?: string }) {
      return request<{ user: AuthUser; wallet: Wallet; token: string }>('/auth/register', {
        method: 'POST',
        body: input,
        auth: false,
      });
    },
    login(input: { email: string; password: string }) {
      return request<{ user: AuthUser; token: string }>('/auth/login', {
        method: 'POST',
        body: input,
        auth: false,
      });
    },
    refresh: refreshSession,
    logout() {
      return request<null>('/auth/logout', {
        method: 'POST',
        auth: false,
        retryOn401: false,
      });
    },
    me() {
      return request<AuthUser>('/auth/me');
    },
  },
  wallets: {
    list() {
      return request<Wallet[]>('/wallets');
    },
    create(currency: Currency) {
      return request<Wallet>('/wallets', { method: 'POST', body: { currency } });
    },
    balance(walletId: string) {
      return request<{
        walletId: string;
        walletNumber: string;
        currency: Currency;
        balance: string;
        status: string;
      }>(`/wallets/${walletId}/balance`);
    },
    topUp(
      walletId: string,
      input: { amount: string; provider?: PaymentProvider; description?: string },
    ) {
      return request<unknown>(`/wallets/${walletId}/top-up`, {
        method: 'POST',
        body: input,
        idempotent: true,
      });
    },
    withdraw(
      walletId: string,
      input: { amount: string; provider?: PaymentProvider; description?: string },
    ) {
      return request<unknown>(`/wallets/${walletId}/withdraw`, {
        method: 'POST',
        body: input,
        idempotent: true,
      });
    },
  },
  transfers: {
    send(input: { fromWalletId: string; toWalletNumber: string; amount: string; note?: string }) {
      return request<unknown>('/transfers', {
        method: 'POST',
        body: input,
        idempotent: true,
      });
    },
  },
  history: {
    list(params: { walletId: string; limit?: number; offset?: number; type?: string }) {
      const qs = new URLSearchParams({
        walletId: params.walletId,
        limit: String(params.limit ?? 20),
        offset: String(params.offset ?? 0),
      });
      if (params.type) qs.set('type', params.type);
      return request<TransactionRecord[]>(`/history?${qs.toString()}`);
    },
  },
  paymentRequests: {
    list() {
      return request<PaymentRequest[]>('/payment-requests');
    },
    create(input: {
      requesterWalletId: string;
      payerEmail: string;
      amount: string;
      note?: string;
    }) {
      return request<PaymentRequest>('/payment-requests', {
        method: 'POST',
        body: input,
        idempotent: true,
      });
    },
    approve(requestId: string, fromWalletId: string) {
      return request<unknown>(`/payment-requests/${requestId}/approve`, {
        method: 'POST',
        body: { fromWalletId },
        idempotent: true,
      });
    },
    decline(requestId: string) {
      return request<PaymentRequest>(`/payment-requests/${requestId}/decline`, {
        method: 'POST',
      });
    },
    cancel(requestId: string) {
      return request<PaymentRequest>(`/payment-requests/${requestId}`, {
        method: 'DELETE',
      });
    },
  },
  merchants: {
    list() {
      return request<Merchant[]>('/merchants');
    },
    pay(input: { merchantId: string; fromWalletId: string; amount: string }) {
      return request<unknown>('/merchants/pay', {
        method: 'POST',
        body: input,
        idempotent: true,
      });
    },
    create(name: string) {
      return request<Merchant>('/merchants', { method: 'POST', body: { name } });
    },
    update(id: string, input: { name: string; status: 'active' | 'suspended' }) {
      return request<Merchant>(`/merchants/${id}`, { method: 'PUT', body: input });
    },
    remove(id: string) {
      return request<Merchant>(`/merchants/${id}`, { method: 'DELETE' });
    },
  },
  admin: {
    listUsers(limit = 50, offset = 0) {
      return request<AuthUser[]>(`/admin/users?limit=${limit}&offset=${offset}`);
    },
    changeRole(userId: string, role: UserRole) {
      return request<AuthUser>(`/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: { role },
      });
    },
    suspendUser(userId: string, reason: string) {
      return request<AuthUser>(`/admin/users/${userId}/suspend`, {
        method: 'POST',
        body: { reason },
      });
    },
    freezeUser(userId: string, reason?: string) {
      return request<{ user: AuthUser; wallets: Wallet[] }>(`/admin/users/${userId}/freeze`, {
        method: 'POST',
        body: reason ? { reason } : {},
      });
    },
    unfreezeUser(userId: string, reason?: string) {
      return request<{ user: AuthUser; wallets: Wallet[] }>(`/admin/users/${userId}/unfreeze`, {
        method: 'POST',
        body: reason ? { reason } : {},
      });
    },
    verifyUser(userId: string) {
      return request<AuthUser>(`/admin/users/${userId}/verify`, {
        method: 'POST',
      });
    },
    createAdmin(input: { name: string; email: string; password: string }) {
      return request<{ user: AuthUser; wallet: Wallet }>('/admin/admins', {
        method: 'POST',
        body: input,
      });
    },
    demoteAdmin(userId: string) {
      return request<AuthUser>(`/admin/admins/${userId}`, {
        method: 'DELETE',
      });
    },
    freezeWallet(walletId: string, reason: string) {
      return request<Wallet>(`/admin/wallets/${walletId}/freeze`, {
        method: 'POST',
        body: { reason },
      });
    },
    unfreezeWallet(walletId: string, reason: string) {
      return request<Wallet>(`/admin/wallets/${walletId}/unfreeze`, {
        method: 'POST',
        body: { reason },
      });
    },
    adjustBalance(
      walletId: string,
      input: { direction: 'credit' | 'debit'; amount: string; reason: string },
    ) {
      return request<unknown>(`/admin/wallets/${walletId}/adjustments`, {
        method: 'POST',
        body: input,
        idempotent: true,
      });
    },
    auditLog(
      params: {
        limit?: number;
        offset?: number;
        action?: string;
        actor_id?: string;
        from?: string;
        to?: string;
      } = {},
    ) {
      const qs = new URLSearchParams({
        limit: String(params.limit ?? 50),
        offset: String(params.offset ?? 0),
      });
      if (params.action) qs.set('action', params.action);
      if (params.actor_id) qs.set('actor_id', params.actor_id);
      if (params.from) qs.set('from', params.from);
      if (params.to) qs.set('to', params.to);
      return request<AuditLogEntry[]>(`/admin/audit-logs?${qs.toString()}`);
    },
  },
};
