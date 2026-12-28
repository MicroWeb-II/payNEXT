const { EventEmitter } = require('node:events');
const pool = require('../../src/config/db');
const logger = require('../../src/observability/logger');
const { withTransaction } = require('../../src/services/moneyService');

afterEach(() => jest.restoreAllMocks());

test('handles a checked-out connection loss and recovers on a fresh client', async () => {
  const log = jest.spyOn(logger, 'error').mockImplementation(() => {});
  const connect = jest.spyOn(pool, 'connect');
  function client() {
    const c = new EventEmitter();
    c.query = jest.fn().mockResolvedValue({});
    c.release = jest.fn(() => pool.emit('release', null, c));
    connect.mockImplementationOnce(async () => {
      pool.emit('acquire', c);
      return c;
    });
    return c;
  }
  const broken = client();
  const healthy = client();
  const error = new Error('connection terminated unexpectedly');
  broken.query.mockResolvedValueOnce({}).mockImplementationOnce(async () => {
    broken.emit('error', error);
    throw error;
  });

  await expect(withTransaction(c => c.query('SELECT 1'))).rejects.toBe(error);
  expect(log).toHaveBeenCalledWith({ err: error }, expect.any(String));
  expect(broken.release).toHaveBeenCalledTimes(1);
  expect(broken.listenerCount('error')).toBe(0);
  await expect(withTransaction(async () => 'recovered')).resolves.toBe('recovered');
  expect(healthy.query.mock.calls.map(([sql]) => sql)).toEqual(['BEGIN', 'COMMIT']);
  expect(healthy.listenerCount('error')).toBe(0);
});

test('a settlement connection failure reaches the API error handler', async () => {
  const { settleMerchant } = require('../../src/controllers/adminController');
  const unavailable = new Error('database unavailable');
  jest.spyOn(pool, 'connect').mockRejectedValueOnce(unavailable);
  const next = jest.fn();
  await settleMerchant({}, {}, next);
  expect(next).toHaveBeenCalledWith(unavailable);
});
