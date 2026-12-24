class CircuitOpenError extends Error {
  constructor(retryAfterMs) {
    super(`Payment provider circuit is open; retry after ${retryAfterMs}ms`);
    this.name = 'CircuitOpenError';
    this.code = 'ECIRCUITOPEN';
    this.retryAfterMs = retryAfterMs;
  }
}

class CircuitBreaker {
  constructor({
    failureThreshold = 5,
    resetTimeoutMs = 30_000,
    shouldTrip = () => true,
    now = () => Date.now(),
  } = {}) {
    if (!Number.isInteger(failureThreshold) || failureThreshold < 1) {
      throw new RangeError('failureThreshold must be a positive integer');
    }
    if (!Number.isFinite(resetTimeoutMs) || resetTimeoutMs < 1) {
      throw new RangeError('resetTimeoutMs must be a positive number');
    }
    if (typeof shouldTrip !== 'function' || typeof now !== 'function') {
      throw new TypeError('shouldTrip and now must be functions');
    }

    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.shouldTrip = shouldTrip;
    this.now = now;
    this.state = 'closed';
    this.failures = 0;
    this.openedAt = null;
    this.probeInFlight = false;
  }

  async execute(operation) {
    if (typeof operation !== 'function') throw new TypeError('operation must be a function');
    this.admit();

    try {
      const result = await operation();
      this.recordSuccess();
      return result;
    } catch (error) {
      if (this.shouldTrip(error)) this.recordFailure();
      else this.recordSuccess();
      throw error;
    }
  }

  admit() {
    if (this.state === 'open') {
      const retryAfterMs = this.resetTimeoutMs - (this.now() - this.openedAt);
      if (retryAfterMs > 0) throw new CircuitOpenError(retryAfterMs);
      this.state = 'half-open';
      this.probeInFlight = false;
    }

    if (this.state === 'half-open') {
      if (this.probeInFlight) throw new CircuitOpenError(this.resetTimeoutMs);
      this.probeInFlight = true;
    }
  }

  recordSuccess() {
    this.state = 'closed';
    this.failures = 0;
    this.openedAt = null;
    this.probeInFlight = false;
  }

  recordFailure() {
    this.failures += 1;
    if (this.state === 'half-open' || this.failures >= this.failureThreshold) {
      this.state = 'open';
      this.openedAt = this.now();
      this.probeInFlight = false;
    }
  }
}

module.exports = { CircuitBreaker, CircuitOpenError };
