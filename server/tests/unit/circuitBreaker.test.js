const { CircuitBreaker, CircuitOpenError } = require('../../src/services/paymentProviders/circuitBreaker');
const { protectPaymentProvider } = require('../../src/services/paymentProviders/protectedPaymentProvider');

test('allows successful calls and resets failure count', async () => {
  const breaker = new CircuitBreaker({ failureThreshold: 2 });
  const operation = jest.fn().mockResolvedValue('ok');

  await expect(breaker.execute(operation)).resolves.toBe('ok');
  expect(operation).toHaveBeenCalledTimes(1);
  expect(breaker.state).toBe('closed');
  expect(breaker.failures).toBe(0);
});

test('opens at the failure threshold and rejects calls until reset timeout', async () => {
  let now = 100;
  const breaker = new CircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 50, now: () => now });
  const operation = jest.fn().mockRejectedValue(new Error('provider unavailable'));

  await expect(breaker.execute(operation)).rejects.toThrow('provider unavailable');
  await expect(breaker.execute(operation)).rejects.toThrow('provider unavailable');
  expect(breaker.state).toBe('open');
  await expect(breaker.execute(operation)).rejects.toBeInstanceOf(CircuitOpenError);
  expect(operation).toHaveBeenCalledTimes(2);

  now += 50;
  await expect(breaker.execute(() => Promise.resolve('recovered'))).resolves.toBe('recovered');
  expect(breaker.state).toBe('closed');
});

test('allows one half-open probe and reopens after a failed probe', async () => {
  let now = 0;
  const breaker = new CircuitBreaker({ failureThreshold: 1, resetTimeoutMs: 10, now: () => now });
  await expect(breaker.execute(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
  now = 10;

  let finishProbe;
  const probe = breaker.execute(() => new Promise((resolve) => {
    finishProbe = resolve;
  }));
  await expect(breaker.execute(() => Promise.resolve('extra probe'))).rejects.toBeInstanceOf(CircuitOpenError);
  finishProbe('healthy');
  await expect(probe).resolves.toBe('healthy');
  expect(breaker.state).toBe('closed');

  await expect(breaker.execute(() => Promise.reject(new Error('offline again')))).rejects.toThrow('offline again');
  now = 20;
  await expect(breaker.execute(() => Promise.reject(new Error('probe failed')))).rejects.toThrow('probe failed');
  expect(breaker.state).toBe('open');
});

test('does not count errors excluded by the provider failure classifier', async () => {
  const breaker = new CircuitBreaker({
    failureThreshold: 1,
    shouldTrip: (error) => error.code !== 'DECLINED',
  });
  const decline = Object.assign(new Error('payment declined'), { code: 'DECLINED' });

  await expect(breaker.execute(() => Promise.reject(decline))).rejects.toBe(decline);
  expect(breaker.state).toBe('closed');
  expect(breaker.failures).toBe(0);
});

test('protects provider top-up and withdrawal methods', async () => {
  const provider = {
    topUp: jest.fn().mockResolvedValue({ providerTransactionId: 'topup-1' }),
    withdraw: jest.fn().mockResolvedValue({ providerTransactionId: 'withdraw-1' }),
  };
  const breaker = new CircuitBreaker();
  const protectedProvider = protectPaymentProvider(provider, breaker);
  const request = { amount: '1.00', currency: 'USD', idempotencyKey: 'operation-key' };

  await expect(protectedProvider.topUp(request)).resolves.toEqual({ providerTransactionId: 'topup-1' });
  await expect(protectedProvider.withdraw(request)).resolves.toEqual({ providerTransactionId: 'withdraw-1' });
  expect(provider.topUp).toHaveBeenCalledWith(request);
  expect(provider.withdraw).toHaveBeenCalledWith(request);
});
