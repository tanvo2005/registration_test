// Runtime config read from env on each call so tests/curl see the values the server was started with.
const VERSIONS = ['v1', 'v2', 'v3'];
const EMAIL_PROVIDERS = ['mailtrap_sandbox', 'smtp', 'mailbox'];

function positiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function getAppVersion() {
  const v = String(process.env.APP_VERSION || 'v3').trim().toLowerCase();
  return VERSIONS.includes(v) ? v : 'v3';
}

/**
 * Email provider selection:
 * - Staging/Render: EMAIL_PROVIDER=mailtrap_sandbox (HTTPS API; Render Free blocks SMTP ports)
 * - Local dev: EMAIL_PROVIDER=smtp (nodemailer) or MAIL_MODE=mailbox (in-memory dev only)
 */
function getEmailProvider() {
  const explicit = String(process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  if (EMAIL_PROVIDERS.includes(explicit)) {
    return explicit;
  }
  const legacyMailMode = String(process.env.MAIL_MODE || '').trim().toLowerCase();
  if (legacyMailMode === 'mailbox') {
    return 'mailbox';
  }
  return 'smtp';
}

/**
 * Security (P06): In-memory test mailbox is strictly forbidden in production
 * so OTPs can never be exposed over public HTTP on Render staging/production.
 */
function isMailboxMode() {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return getEmailProvider() === 'mailbox';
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

/**
 * Number of reverse proxy hops in front of Express (P12):
 * - Local / single proxy (Render direct): 1
 * - Netlify proxy -> Render proxy -> Express: 2
 */
function getTrustProxyHops() {
  return positiveInt(process.env.TRUST_PROXY_HOPS, 1);
}

module.exports = {
  getAppVersion,
  getEmailProvider,
  isMailboxMode,
  isRateLimitDisabled,
  getOtpTtlSeconds,
  getOtpResendCooldownSeconds,
  getOtpMaxAttempts,
  getTrustProxyHops,
};
