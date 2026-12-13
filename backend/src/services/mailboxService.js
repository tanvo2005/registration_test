// In-memory test mailbox (MAIL_MODE=mailbox). For test environments only: OTPs are readable over HTTP.
const MAX_MESSAGES = 200;
const messages = [];

function addMessage({ to, subject, otp }) {
  messages.unshift({ to: String(to).toLowerCase(), subject, otp, createdAt: new Date().toISOString() });
  if (messages.length > MAX_MESSAGES) messages.length = MAX_MESSAGES;
}

function listMessages() {
  return messages;
}

function latestFor(to) {
  const email = String(to || '').trim().toLowerCase();
  return messages.find((m) => m.to === email) || null;
}

function clearMessages() {
  messages.length = 0;
}

module.exports = { addMessage, listMessages, latestFor, clearMessages };
