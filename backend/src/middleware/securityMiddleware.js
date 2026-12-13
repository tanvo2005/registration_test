const rateLimit = require('express-rate-limit');
const { isRateLimitDisabled } = require('../config/appConfig');

function getAllowedOrigins() {
  const raw = process.env.CLIENT_ORIGIN || 'http://localhost:3000';
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function csrfOriginProtection(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const allowedOrigins = getAllowedOrigins();
  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  if (originHeader) {
    const normalizedOrigin = originHeader.replace(/\/+$/, '');
    if (!allowedOrigins.includes(normalizedOrigin)) {
      return res.status(403).json({
        success: false,
        message: 'Yêu cầu bị từ chối do nguồn truy cập (Origin) không hợp lệ.',
      });
    }
    return next();
  }

  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin.replace(/\/+$/, '');
      if (!allowedOrigins.includes(refererOrigin)) {
        return res.status(403).json({
          success: false,
          message: 'Yêu cầu bị từ chối do nguồn giới thiệu (Referer) không hợp lệ.',
        });
      }
      return next();
    } catch (_error) {
      return res.status(403).json({
        success: false,
        message: 'Yêu cầu bị từ chối do Referer không hợp lệ.',
      });
    }
  }

  if (process.env.NODE_ENV === 'production' && req.cookies && req.cookies.auth_token) {
    return res.status(403).json({
      success: false,
      message: 'Thiếu thông tin Origin/Referer cho yêu cầu xác thực.',
    });
  }

  return next();
}

function createRateLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    // RATE_LIMIT_DISABLED=true is for automated test runs only
    skip: () => isRateLimitDisabled(),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });
}

const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Quá nhiều yêu cầu đăng ký từ địa chỉ IP này. Vui lòng thử lại sau 15 phút.',
});

const verifyOtpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Quá nhiều yêu cầu xác thực OTP. Vui lòng thử lại sau 15 phút.',
});

const resendOtpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Quá nhiều yêu cầu gửi lại OTP. Vui lòng thử lại sau 15 phút.',
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau 15 phút.',
});

module.exports = {
  getAllowedOrigins,
  csrfOriginProtection,
  registerLimiter,
  verifyOtpLimiter,
  resendOtpLimiter,
  loginLimiter,
};
