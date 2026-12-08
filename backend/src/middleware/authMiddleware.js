const ApiError = require('../utils/ApiError');
const { verifyAuthToken } = require('../utils/jwt');
const { User } = require('../models');

async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required.');
    }

    const token = header.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token missing.');
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (_err) {
      throw new ApiError(401, 'Invalid or expired session. Please sign in again.');
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.is_active) {
      throw new ApiError(401, 'Account is inactive or not found.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireOwner(req, _res, next) {
  if (!req.user || req.user.role !== 'owner') {
    return next(new ApiError(403, 'Permission denied: owner role required.'));
  }
  return next();
}

module.exports = { authenticate, requireOwner };
