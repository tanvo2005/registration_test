const nodemailer = require('nodemailer');
const { getOtpTtlSeconds, getOtpMaxAttempts, isMailboxMode } = require('../config/appConfig');
const mailbox = require('./mailboxService');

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
 * Send 6-digit OTP verification email via SMTP.
 * Security: never logs OTP code or SMTP credentials.
 */
async function sendOtpEmail({ to, fullName, otp }) {
  const mailFrom = process.env.MAIL_FROM || process.env.SMTP_USER;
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

