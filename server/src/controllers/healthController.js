const { checkReadiness } = require('../config/db');

/** Readiness probe: the API is up and can reach PostgreSQL. */
module.exports = async function health(req, res) {
  try {
    await checkReadiness();
    res.json({ success: true, service: 'paynext-api', database: 'ok', time: new Date().toISOString() });
  } catch (error) {
    req.log?.warn({ err: error }, 'Readiness check failed');
    res.status(503).json({ success: false, service: 'paynext-api', database: 'unavailable' });
  }
};
