const { verifySessionToken } = require('../utils/jwt');
const env = require('../config/env');
const userModel = require('../models/user.model');

// Verifies the session cookie and attaches the current user to req.user.
// Any route needing "must be logged in" uses this middleware — enforced
// here on the backend, never left to the frontend to decide.
async function requireAuth(req, res, next) {
  try {
    // Vercel and Railway are different sites, so Safari may block their
    // cross-site cookies entirely.  Accept the same short-lived session JWT
    // in Authorization as a first-class transport for those browsers, while
    // preserving the httpOnly-cookie path for existing clients.
    const authorization = req.get('authorization') || '';
    const bearerToken = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : null;
    const token = bearerToken || req.cookies?.[env.sessionCookieName];
    if (!token) {
      return res.status(401).json({ error: 'Not authenticated.' });
    }

    const payload = verifySessionToken(token);
    const user = await userModel.findById(payload.sub);

    if (!user || user.status !== 'active') {
      return res.status(401).json({ error: 'Not authenticated.' });
    }

    req.user = userModel.toPublicUser(user);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
}

// Layered on top of requireAuth. Admin status is read from the database
// record attached by requireAuth, never from anything the client sends —
// so a user cannot grant themselves admin by editing the browser.
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
