const jwt = require('jsonwebtoken');
const User = require('../models/User');

const AUTH_COOKIE_NAME = 'auth_token';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in environment variables.');
  }
  return secret;
}

/**
 * Cookie options for storing the session JWT (P05).
 * With Netlify proxying /api/* -> Render, browser sees same-origin requests,
 * so SameSite=Lax works across all browsers (including Safari/Incognito) and strengthens CSRF defense.
 */
function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  };
}

function getClearAuthCookieOptions() {
  const { maxAge: _omit, ...clearOptions } = getAuthCookieOptions();
  return clearOptions;
}

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies[AUTH_COOKIE_NAME];

    if (!token || typeof token !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (_jwtErr) {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
      });
    }

    const user = await User.findById(decoded.sub);

    if (!user || !user.isVerified || user.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không hợp lệ hoặc chưa được kích hoạt.',
      });
    }

    if (typeof decoded.tokenVersion !== 'number' || user.tokenVersion !== decoded.tokenVersion) {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập đã bị vô hiệu hóa. Vui lòng đăng nhập lại.',
      });
    }

    req.user = {
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
      status: user.status,
      createdAt: user.createdAt,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  AUTH_COOKIE_NAME,
  getJwtSecret,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
  requireAuth,
};

/**
 * Role guard, used after requireAuth.
 */
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền truy cập trang này.',
      });
    }
    return next();
  };
}

module.exports.requireRole = requireRole;
