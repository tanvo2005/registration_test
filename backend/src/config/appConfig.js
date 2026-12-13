// Runtime config read from env on each call so tests/curl see the values the server was started with.
const VERSIONS = ['v1', 'v2', 'v3'];

function positiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function getAppVersion() {
  const v = String(process.env.APP_VERSION || 'v3').trim().toLowerCase();
  return VERSIONS.includes(v) ? v : 'v3';
}

function isMailboxMode() {
  return String(process.env.MAIL_MODE || 'smtp').trim().toLowerCase() === 'mailbox';
}

function isRateLimitDisabled() {
  return process.env.RATE_LIMIT_DISABLED === 'true';
}

function getOtpTtlSeconds() {
  return positiveInt(process.env.OTP_TTL_SECONDS, 300);
}

function getOtpResendCooldownSeconds() {
  return positiveInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 60);
}

function getOtpMaxAttempts() {
  return getAppVersion() === 'v3' ? 3 : 5;
}

module.exports = {
  getAppVersion,
  isMailboxMode,
  isRateLimitDisabled,
  getOtpTtlSeconds,
  getOtpResendCooldownSeconds,
  getOtpMaxAttempts,
};
