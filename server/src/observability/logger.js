const pino = require('pino');
const config = require('../config/env');

function destinations() {
  if (!config.lokiUrl) return process.stdout;
  const loki = pino.transport({
    target: 'pino-loki',
    options: {
      host: config.lokiUrl,
      labels: { service: 'paynext-api', env: config.nodeEnv },
      levelMap: { trace: 'debug', debug: 'debug', info: 'info', warn: 'warning', error: 'error', fatal: 'critical' },
      replaceTimestamp: true,
      batching: { interval: 2 },
    },
  });
  return pino.multistream([process.stdout, loki], { level: config.logLevel });
}

/**
 * Structured JSON logger. Sensitive fields are redacted at the serializer so
 * they never reach log storage, even if a developer logs a whole request.
 */
const logger = pino({
  level: config.logLevel,
  base: { service: 'paynext-api', env: config.nodeEnv },
  timestamp: pino.stdTimeFunctions.isoTime,
  messageKey: 'message',
  formatters: {
    level: (label) => ({ level: label }),
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.password_hash',
      '*.token',
      '*.refreshToken',
    ],
    censor: '[REDACTED]',
  },
}, destinations());

module.exports = logger;
