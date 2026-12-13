const { isDatabaseConnected, sanitizeDbError } = require('../config/database');

/**
 * Guard middleware returning 503 if MongoDB is temporarily unavailable.
 */
function requireDatabaseConnection(_req, res, next) {
  if (!isDatabaseConnected()) {
    return res.status(503).json({
      success: false,
      message: 'Hệ thống cơ sở dữ liệu tạm thời không khả dụng. Vui lòng thử lại sau.',
    });
  }
  return next();
}

/**
 * 404 Not Found handler for undefined API routes.
 */
function notFoundHandler(_req, res) {
  return res.status(404).json({
    success: false,
    message: 'Không tìm thấy tài nguyên yêu cầu.',
  });
}

/**
 * Centralized error handler.
 * Security: never exposes stack traces, DB internals, or sensitive credentials.
 */
function errorHandler(err, _req, res, _next) {
  // Handle malformed JSON body
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Định dạng JSON không hợp lệ.',
    });
  }

  // Handle CORS rejection
  if (err && err.message === 'CORS_ORIGIN_NOT_ALLOWED') {
    return res.status(403).json({
      success: false,
      message: 'Nguồn truy cập không được phép bởi chính sách CORS.',
    });
  }

  // Handle MongoDB duplicate key race condition
  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Email đã được sử dụng.',
    });
  }

  // Handle Mongoose validation errors
  if (err && err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu đầu vào không hợp lệ.',
      errors,
    });
  }

  // Handle MongoDB connection/network errors
  if (err && (err.name === 'MongoNetworkError' || err.name === 'MongooseServerSelectionError')) {
    console.error('[ERROR] Database unavailable:', sanitizeDbError(err.message));
    return res.status(503).json({
      success: false,
      message: 'Hệ thống cơ sở dữ liệu tạm thời không khả dụng. Vui lòng thử lại sau.',
    });
  }

  const statusCode = err && err.statusCode ? err.statusCode : 500;
  const safeMessage =
    statusCode < 500 && err && err.message
      ? err.message
      : 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.';

  if (statusCode >= 500) {
    console.error('[ERROR] Internal server error:', sanitizeDbError(err ? err.message : 'Unknown error'));
  }

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
  });
}

module.exports = {
  requireDatabaseConnection,
  notFoundHandler,
  errorHandler,
};
