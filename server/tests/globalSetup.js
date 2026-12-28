module.exports = async () => {
  process.env.NODE_ENV = 'test';
  process.env.PAYER_EMAIL_KEY ||= require('node:crypto').randomBytes(32).toString('hex');
  process.env.LOG_LEVEL ||= 'silent';
  const pool = require('../src/config/db');
  if (!/(?:^|_)test$/.test(pool.options.database || '')) {
    throw new Error('Use a disposable test database ending in _test before running Jest.');
  }
  const migrate = require('../src/migrate');
  try {
    await migrate();
  } finally {
    await pool.end();
  }
};
