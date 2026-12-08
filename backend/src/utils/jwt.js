const jwt = require('jsonwebtoken');

function signAuthToken(user) {
  const secret = process.env.JWT_SECRET || 'tsmart_dev_secret';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    {
      sub: user.id || user._id.toString(),
      shop_id: user.shop_id.toString(),
      role: user.role
    },
    secret,
    { expiresIn }
  );
}

function verifyAuthToken(token) {
  const secret = process.env.JWT_SECRET || 'tsmart_dev_secret';
  return jwt.verify(token, secret);
}

module.exports = { signAuthToken, verifyAuthToken };
