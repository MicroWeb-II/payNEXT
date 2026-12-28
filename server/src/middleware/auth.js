const jwt = require('jsonwebtoken');
const config = require('../config/env');
const userModel = require('../models/userModel');

const ALGORITHM = 'HS256';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      is_verified: Boolean(user.is_verified),
      typ: 'access',
    },
    config.auth.jwtSecret,
    {
      algorithm: ALGORITHM,
      expiresIn: config.auth.accessTokenTtlSeconds,
      issuer: config.auth.jwtIssuer,
      audience: config.auth.jwtAudience,
    },
  );
}

function verifyToken(token) {
  const payload = jwt.verify(token, config.auth.jwtSecret, {
    algorithms: [ALGORITHM],
    issuer: config.auth.jwtIssuer,
    audience: config.auth.jwtAudience,
  });
  if (payload.typ !== 'access' || !payload.sub) throw new Error('Not an access token');
  return payload;
}

function unauthorized(res, error) {
  res.set('WWW-Authenticate', 'Bearer');
  return res.status(401).json({ success: false, error });
}

/**
 * Authenticate a bearer access token and load the user from the database, so
 * role changes, verification changes, freezes and suspensions apply immediately
 * rather than when the token expires.
 */
async function requireAuth(req, res, next) {
  const header = req.get ? req.get('Authorization') : req.headers?.authorization;
  const token = header && header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return unauthorized(res, 'Missing token');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return unauthorized(res, 'Invalid or expired token');
  }

  try {
    const user = await userModel.findById(payload.sub);
    if (!user) return unauthorized(res, 'Account no longer exists');
    if (user.status !== 'active') {
      return res.status(403).json({ success: false, error: `Account is ${user.status}` });
    }
    if (user.is_frozen) {
      return res.status(403).json({ success: false, error: 'Account is frozen' });
    }
    req.user = {
      sub: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      fullName: user.full_name,
      is_verified: Boolean(user.is_verified),
      is_frozen: Boolean(user.is_frozen),
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireRole(...roles) {
  const allowed = roles.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    if (!req.user || !allowed.includes(String(req.user.role).toLowerCase())) {
      return res.status(403).json({ success: false, error: 'Forbidden: insufficient permissions' });
    }
    return next();
  };
}

function requireVerified(req, res, next) {
  if (!req.user || !req.user.is_verified) {
    return res.status(403).json({
      success: false,
      error: 'Account not verified. Complete verification to add money.',
    });
  }
  return next();
}

module.exports = { signToken, verifyToken, requireAuth, requireRole, requireVerified };
