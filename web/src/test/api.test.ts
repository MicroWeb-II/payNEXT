import { afterEach, expect, it, vi } from 'vitest';
import { api, setAccessToken } from '../lib/api';

afterEach(() => {
  setAccessToken(null);
  vi.unstubAllGlobals();
});

const ok = () => Response.json({ success: true, data: {} });
const pay = () => api.wallets.topUp('wallet', { amount: '5.00' });

it('keeps one key until an uncertain payment is confirmed', async () => {
  const send = vi.fn()
    .mockRejectedValueOnce(new TypeError('Lost connection'))
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(new Response(null, { status: 409, headers: { 'Retry-After': '1' } }))
    .mockResolvedValueOnce(new Response('unexpected'))
    .mockResolvedValueOnce(ok())
    .mockResolvedValueOnce(ok());
  vi.stubGlobal('fetch', send);
  for (let i = 0; i < 4; i++) await expect(pay()).rejects.toThrow();
  await pay();
  await pay();
  const keys = send.mock.calls.map(([, opts]) => opts.headers['Idempotency-Key']);
  expect(keys[0]).toBeTruthy();
  expect(new Set(keys.slice(0, 5)).size).toBe(1);
  expect(keys[5]).not.toBe(keys[0]);
});

it('shares session refresh and reuses the payment key after authentication', async () => {
  const session = () => Response.json({ success: true, data: { token: 'mock' } });
  const send = vi.fn()
    .mockResolvedValueOnce(session())
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(session())
    .mockResolvedValueOnce(ok());
  vi.stubGlobal('fetch', send);
  await Promise.all([api.auth.refresh(), api.auth.refresh()]);
  expect(send).toHaveBeenCalledTimes(1);
  await pay();
  expect(send.mock.calls[3][1].headers['Idempotency-Key'])
    .toBe(send.mock.calls[1][1].headers['Idempotency-Key']);
});
