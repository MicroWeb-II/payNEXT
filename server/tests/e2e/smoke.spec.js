const { test, expect } = require('@playwright/test');
const { pool, resetDatabase } = require('../helpers/db');

const API = 'http://127.0.0.1:3000/api/v1';

test.beforeAll(async () => {
  await resetDatabase();
});

test.afterAll(async () => {
  await pool.end();
});

test('register, log in, top up, transfer, view history and log out', async ({ page }) => {
  const consoleErrors = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  const recipientResponse = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `recipient-${Date.now()}@example.com`, password: 'Password123', fullName: 'Smoke Recipient' }),
  });
  expect(recipientResponse.status).toBe(201);
  const recipient = (await recipientResponse.json()).data.wallet;
  const email = `smoke-${Date.now()}@example.com`;

  // Register (the client enforces the same password policy as the API).
  await page.goto('/#/register');
  await page.locator('#register-name').fill('Smoke User');
  await page.locator('#register-email').fill(email);
  await page.locator('#register-password').fill('weakpass');
  await page.locator('#register-submit-btn').click();
  await expect(page.locator('#register-error')).toContainText('letter and a number');
  await page.locator('#register-password').fill('Password123');
  await page.locator('#register-submit-btn').click();
  await expect(page).toHaveURL(/#\/dashboard$/);
  await expect(page.locator('#dash-wallet-number')).toContainText('PAYNX-');
  await expect(page.locator('#dash-user-email')).toHaveText(email);

  // Log out, then log back in.
  await page.locator('#logout-button').click();
  await expect(page).toHaveURL(/#\/login$/);
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill('WrongPass1');
  await page.locator('#login-submit-btn').click();
  await expect(page.locator('#login-error')).toContainText('Invalid email or password');
  await page.locator('#login-password').fill('Password123');
  await page.locator('#login-submit-btn').click();
  await expect(page).toHaveURL(/#\/dashboard$/);

  // Unverified users are blocked from adding money until verified.
  await page.locator('#topup-amount').fill('25.00');
  await page.locator('#topup-submit-btn').click();
  await expect(page.locator('#topup-error')).toContainText('Account not verified');

  // Verify the account in the database, then complete top-up.
  await pool.query('UPDATE users SET is_verified = TRUE WHERE email = $1', [email]);
  await page.locator('#topup-amount').fill('25.00');
  await page.locator('#topup-submit-btn').click();
  await expect(page.locator('#dash-wallet-balance')).toContainText('25.00');

  // A failed transfer shows an error and leaves the UI usable.
  await page.locator('#transfer-to-wallet').fill(recipient.wallet_number);
  await page.locator('#transfer-amount').fill('500.00');
  await page.locator('#transfer-submit-btn').click();
  await expect(page.locator('#transfer-error')).toContainText('Insufficient funds');
  await expect(page.locator('#transfer-submit-btn')).toBeEnabled();

  await page.locator('#transfer-amount').fill('5.00');
  await page.locator('#transfer-submit-btn').click();
  await expect(page.locator('#dash-wallet-balance')).toContainText('20.00');

  // History shows both movements.
  await expect(page.locator('#transactions-container')).toContainText('TRANSFER OUT');
  await expect(page.locator('#transactions-container')).toContainText('TOP UP');

  // Force the refresh-cookie path rather than reusing sessionStorage.
  await page.evaluate(() => sessionStorage.removeItem('paynext_token'));
  const refreshed = page.waitForResponse(r => r.url().endsWith('/auth/refresh') && r.status() === 200);
  await page.reload();
  await refreshed;
  await expect(page).toHaveURL(/#\/dashboard$/);
  await expect(page.locator('#dash-wallet-balance')).toContainText('20.00');

  await page.locator('#logout-button').click();
  await expect(page).toHaveURL(/#\/login$/);
  await expect(page.locator('#nav-auth')).toBeHidden();

  // After logout the session cannot be restored.
  await page.goto('/#/dashboard');
  await expect(page).toHaveURL(/#\/login$/);

  expect(consoleErrors).toEqual([]);
});

test('staging Swagger UI renders the transfer endpoint', async ({ page }) => {
  await page.goto(API + '/docs');
  await expect(page.locator('#swagger-ui .opblock-post').filter({ hasText: '/transfers' })).toBeVisible();
});

test('a retry after a lost top-up response credits the wallet only once', async ({ page }) => {
  await page.goto('/#/register');
  await page.fill('#register-name', 'Retry Test');
  const email = 'retry-' + Date.now() + '@example.com';
  await page.fill('#register-email', email);
  await page.fill('#register-password', 'Password123');
  await page.click('#register-submit-btn');
  await expect(page.locator('#dash-wallet-number')).toContainText('PAYNX-');
  await pool.query('UPDATE users SET is_verified = TRUE WHERE email = $1', [email]);
  const keys = [];
  await page.route('**/wallets/*/top-up', async route => {
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length === 1) {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.fulfill({ status: 502, body: 'Gateway error' });
    } else {
      await route.continue();
    }
  });
  await page.fill('#topup-amount', '7.00');
  await page.click('#topup-submit-btn');
  await expect(page.locator('#topup-error')).toBeVisible();
  await page.click('#topup-submit-btn');
  await expect(page.locator('#dash-wallet-balance')).toContainText('7.00');
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

test('a wallet refresh with no active wallet clears stale balances and history', async ({ page }) => {
  await page.goto('/#/register');
  await page.fill('#register-name', 'Wallet Test');
  await page.fill('#register-email', 'inactive-' + Date.now() + '@example.com');
  await page.fill('#register-password', 'Password123');
  await page.click('#register-submit-btn');
  await expect(page.locator('#dash-wallet-number')).toContainText('PAYNX-');
  await page.route('**/api/v1/wallets', route => route.fulfill({
    json: { success: true, data: [{ status: 'frozen' }] },
  }));
  await page.click('#btn-refresh-wallet');
  await expect(page.locator('#dash-wallet-number')).not.toContainText('PAYNX-');
  await expect(page.locator('#dash-wallet-balance')).toHaveText('Unavailable');
  await expect(page.locator('#transactions-container')).toContainText('No active wallet');
});

test('React dashboard fits mobile screens and replays an interrupted payment once', async ({ page }) => {
  test.skip(process.env.PW_TEST_WEB !== '1', 'Build web/dist and enable PW_TEST_WEB to run');
  const email = `mobile-${Date.now()}@example.com`;
  await page.goto('http://127.0.0.1:4174/signup');
  await page.fill('#signup-name', 'Mobile Tester');
  await page.fill('#signup-email', email);
  await page.fill('#signup-password', require('node:crypto').randomUUID() + 'a1');
  await page.click('button[type=submit]');
  await page.click('a[href="/dashboard"]');
  const balance = page.getByTestId('dashboard-balance');
  await expect(balance).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }

  await pool.query('UPDATE users SET is_verified = TRUE WHERE email = $1', [email]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.getByRole('button', { name: 'Add money', exact: true }).click();
  await page.fill('#tx-amount', '25.00');
  let attempts = 0;
  await page.route('**/wallets/*/top-up', async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    if (++attempts === 1) return route.fulfill({ status: 502, body: 'Unavailable' });
    expect(response.headers()['idempotent-replayed']).toBe('true');
    await route.fulfill({ response });
  });
  const confirm = page.getByRole('button', { name: 'Confirm', exact: true });
  await confirm.click();
  await expect(page.getByText(/status 502/)).toBeVisible();
  await confirm.click();
  await expect(balance).toContainText('25.00');
  expect(attempts).toBe(2);
});
