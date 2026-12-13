const nodemailer = require('nodemailer');
const {
  getEmailProvider,
  getOtpTtlSeconds,
  getOtpMaxAttempts,
  isMailboxMode,
} = require('../config/appConfig');
const mailbox = require('./mailboxService');

const MAILTRAP_TIMEOUT_MS = 15000;
let cachedTransporter = null;

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDuration(seconds) {
  return seconds % 60 === 0 ? `${seconds / 60} phút` : `${seconds} giây`;
}

function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    const err = new Error('SMTP_NOT_CONFIGURED');
    err.statusCode = 503;
    throw err;
  }

  cachedTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === 'true' || Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
}

/**
 * Send email via Mailtrap Email Sandbox HTTPS API (P01).
 * Works on Render Free tier where outbound SMTP ports (25/465/587) are blocked.
 * Security: never logs MAILTRAP_API_TOKEN or plaintext OTP.
 */
async function sendViaMailtrapSandbox({ to, fullName, subject, text, html }) {
  const apiToken = (process.env.MAILTRAP_API_TOKEN || '').trim();
  const sandboxId = (process.env.MAILTRAP_SANDBOX_ID || '').trim();
  const fromAddress = (process.env.MAIL_FROM_ADDRESS || 'no-reply@registration-test.local').trim();
  const fromName = (process.env.MAIL_FROM_NAME || 'Registration Test System').trim();

  if (!apiToken || !sandboxId) {
    const err = new Error('MAILTRAP_SANDBOX_NOT_CONFIGURED');
    err.statusCode = 503;
    throw err;
  }

  const endpoint = `https://sandbox.api.mailtrap.io/api/send/${encodeURIComponent(sandboxId)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MAILTRAP_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: {
          email: fromAddress,
          name: fromName,
        },
        to: [
          {
            email: to,
            ...(fullName ? { name: fullName } : {}),
          },
        ],
        subject,
        text,
        html,
        category: 'OTP Verification',
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Log only HTTP status to avoid leaking token, recipient PII, or OTP
      console.error(`[EMAIL] Mailtrap Sandbox API rejected request with HTTP ${response.status}`);
      const apiErr = new Error('Không thể gửi email OTP lúc này. Vui lòng thử lại sau.');
      apiErr.statusCode = 503;
      throw apiErr;
    }

    return await response.json();
  } catch (error) {
    if (error && error.statusCode === 503) {
      throw error;
    }
    const reason = error && error.name === 'AbortError' ? 'Request timeout' : (error && error.message) || 'Unknown error';
    console.error('[EMAIL] Mailtrap Sandbox API error:', reason);
    const serviceError = new Error('Không thể gửi email OTP lúc này. Vui lòng thử lại sau.');
    serviceError.statusCode = 503;
    throw serviceError;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Send 6-digit OTP verification email.
 * - Staging/Render: EMAIL_PROVIDER=mailtrap_sandbox (HTTPS API)
 * - Local dev: EMAIL_PROVIDER=smtp (nodemailer) or MAIL_MODE=mailbox (dev only)
 * Security: never logs OTP code, SMTP credentials, or Mailtrap API token.
 */
async function sendOtpEmail({ to, fullName, otp }) {
  const safeName = escapeHtml(fullName || 'bạn');
  const ttlText = formatDuration(getOtpTtlSeconds());
  const maxAttempts = getOtpMaxAttempts();

  const subject = 'Mã xác thực email OTP - Registration Test System';
  const text = [
    `Xin chào ${fullName || 'bạn'},`,
    '',
    `Mã OTP xác thực email của bạn là: ${otp}`,
    `Mã có hiệu lực trong ${ttlText} và chỉ được sử dụng một lần.`,
    'Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.',
    '',
    'Trân trọng,',
    'Registration Test System',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #2563eb; margin-bottom: 12px;">Xác thực địa chỉ email</h2>
      <p>Xin chào <strong>${safeName}</strong>,</p>
      <p>Cảm ơn bạn đã đăng ký tài khoản tại <strong>Registration Test System</strong>. Vui lòng sử dụng mã OTP bên dưới để hoàn tất xác thực email:</p>
      <div style="margin: 24px 0; padding: 16px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; text-align: center;">
        <span style="font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #1d4ed8;">${otp}</span>
      </div>
      <p style="font-size: 14px; color: #475569;">
        • Mã OTP có hiệu lực trong <strong>${ttlText}</strong>.<br>
        • Mã chỉ được sử dụng <strong>một lần</strong> và tối đa ${maxAttempts} lần nhập sai.<br>
        • Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
      </p>
    </div>
  `;

  if (isMailboxMode()) {
    mailbox.addMessage({ to, subject, otp });
    return { mailbox: true };
  }

  if (getEmailProvider() === 'mailtrap_sandbox') {
    return sendViaMailtrapSandbox({ to, fullName, subject, text, html });
  }

  const mailFrom = process.env.MAIL_FROM || process.env.MAIL_FROM_ADDRESS || process.env.SMTP_USER;

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: mailFrom,
      to,
      subject,
      text,
      html,
    });

    // Dev-only Ethereal preview URL (never logs plaintext OTP)
    if (
      process.env.NODE_ENV !== 'production' &&
      process.env.OTP_DEBUG_LOG === 'true'
    ) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log('[EMAIL] Ethereal preview URL:', previewUrl);
      }
    }

    return info;
  } catch (error) {
    // Do not log SMTP credentials or OTP
    console.error('[EMAIL] Failed to send OTP email:', error.message);
    const serviceError = new Error('Không thể gửi email OTP lúc này. Vui lòng thử lại sau.');
    serviceError.statusCode = 503;
    throw serviceError;
  }
}

module.exports = {
  sendOtpEmail,
};
