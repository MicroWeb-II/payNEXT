function protectPaymentProvider(provider, breaker) {
  if (!provider || typeof provider.topUp !== 'function' || typeof provider.withdraw !== 'function') {
    throw new TypeError('Payment provider must implement topUp and withdraw');
  }
  if (!breaker || typeof breaker.execute !== 'function') {
    throw new TypeError('A circuit breaker is required');
  }

  return Object.freeze({
    topUp: (request) => breaker.execute(() => provider.topUp(request)),
    withdraw: (request) => breaker.execute(() => provider.withdraw(request)),
  });
}

module.exports = { protectPaymentProvider };
