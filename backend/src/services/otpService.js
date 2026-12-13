const crypto = require('crypto');
const EmailOTP = require('../models/EmailOTP');
const {
  getOtpTtlSeconds,
  getOtpResendCooldownSeconds,
  getOtpMaxAttempts,
} = require('../config/appConfig');

const OTP_RESEND_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const OTP_MAX_RESENDS_PER_HOUR = 3;

function getOtpSecret() {
  const secret = process.env.OTP_SECRET;
  if (!secret) {
    throw new Error('OTP_SECRET is not configured in environment variables.');
  }
  return secret;
}

/**
 * Generate cryptographically secure 6-digit OTP using crypto.randomInt.
 */
function generateOtpCode() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

/**
 * Hash OTP with HMAC-SHA256 bound to the normalized email.
 */
function hashOtp(email, otp) {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${email}:${otp}`)
    .digest('hex');
}

/**
 * Constant-time comparison of candidate OTP against stored HMAC-SHA256 hash.
 */
function verifyOtpHash(email, candidateOtp, storedHash) {
  const computedHex = hashOtp(email, candidateOtp);
  const computedBuf = Buffer.from(computedHex, 'hex');
  const storedBuf = Buffer.from(String(storedHash || ''), 'hex');

  if (computedBuf.length !== storedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(computedBuf, storedBuf);
}

/**
 * Evaluate cooldown (OTP_RESEND_COOLDOWN_SECONDS) and hourly resend cap (3/hour) for a pending user.
 * Returns { allowed, retryAfterSeconds, message, nextResendCount, nextWindowStart }.
 */
function checkResendLimits(user, { isResend }) {
  const now = Date.now();
  const OTP_RESEND_COOLDOWN_MS = getOtpResendCooldownSeconds() * 1000;

  if (user.lastOtpSentAt) {
    const elapsedSinceLast = now - new Date(user.lastOtpSentAt).getTime();
    if (elapsedSinceLast < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedSinceLast) / 1000);
      return {
        allowed: false,
        retryAfterSeconds,
        message: `Vui lòng chờ ${retryAfterSeconds} giây trước khi yêu cầu mã OTP mới.`,
      };
    }
  }

  const windowStartMs = user.otpResendWindowStart
    ? new Date(user.otpResendWindowStart).getTime()
    : 0;
  const withinWindow = windowStartMs > 0 && now - windowStartMs < OTP_RESEND_WINDOW_MS;
  const currentCount = withinWindow ? user.otpResendCount || 0 : 0;

  if (isResend && currentCount >= OTP_MAX_RESENDS_PER_HOUR) {
    const retryAfterSeconds = Math.ceil((windowStartMs + OTP_RESEND_WINDOW_MS - now) / 1000);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, retryAfterSeconds),
      message: 'Bạn đã vượt quá giới hạn gửi lại OTP (tối đa 3 lần/giờ). Vui lòng thử lại sau.',
    };
  }

  const nextResendCount = isResend ? currentCount + 1 : currentCount;
  const nextWindowStart = isResend
    ? withinWindow
      ? new Date(windowStartMs)
      : new Date(now)
    : withinWindow
      ? new Date(windowStartMs)
      : null;

  return {
    allowed: true,
    retryAfterSeconds: 0,
    nextResendCount,
    nextWindowStart,
  };
}

/**
 * Invalidate any existing active OTP for this email and issue a new hashed OTP.
 * Ensures at most 1 active OTP exists per email.
 */
async function issueOtpForEmail(email, resendCount) {
  const otp = generateOtpCode();
  const otpHash = hashOtp(email, otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + getOtpTtlSeconds() * 1000);

  // Invalidate any previous active OTPs for this email immediately
  await EmailOTP.updateMany({ email, isUsed: false }, { $set: { isUsed: true } });

  const otpDoc = await EmailOTP.create({
    email,
    otpHash,
    expiresAt,
    attempts: 0,
    resendCount,
    isUsed: false,
    createdAt: now,
  });

  return { otp, otpDoc };
}

/**
 * Rollback a newly created OTP if SMTP delivery fails so no undelivered active OTP remains.
 */
async function rollbackOtp(otpDocId) {
  if (!otpDocId) return;
  await EmailOTP.deleteOne({ _id: otpDocId });
}

module.exports = {
  getOtpMaxAttempts,
  generateOtpCode,
  hashOtp,
  verifyOtpHash,
  checkResendLimits,
  issueOtpForEmail,
  rollbackOtp,
};

