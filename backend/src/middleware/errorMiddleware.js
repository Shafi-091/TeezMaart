const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.originalUrl}`));
}

function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const keys = Object.keys(err.keyPattern || {});
    if (keys.includes('email')) {
      message = 'An account with this email already exists.';
    } else if (keys.includes('sku')) {
      message = 'A variant with this SKU already exists in your shop.';
    } else if (keys.includes('phone_normalized')) {
      message = 'Another customer already uses this mobile number.';
    } else if (keys.includes('size') && keys.includes('color')) {
      message = 'Duplicate size and color variant for this product.';
    } else {
      message = 'Duplicate record already exists.';
    }
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const firstErr = Object.values(err.errors || {})[0];
    message = firstErr ? firstErr.message : 'Validation error.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid ID format.';
  }

  res.status(statusCode).json({
    error: message
  });
}

module.exports = { notFound, errorHandler };
