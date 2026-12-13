const express = require('express');
const mailbox = require('../services/mailboxService');

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// HTML page: GET /dev/mailbox
const pageRouter = express.Router();
pageRouter.get('/', (_req, res) => {
  const items = mailbox
    .listMessages()
    .map(
      (m) => `
    <li class="mail" data-testid="mail-item" data-to="${escapeHtml(m.to)}">
      <div><strong>Đến:</strong> <span data-testid="mail-to">${escapeHtml(m.to)}</span></div>
      <div><strong>Tiêu đề:</strong> <span data-testid="mail-subject">${escapeHtml(m.subject)}</span></div>
      <div><strong>OTP:</strong> <span data-testid="mail-otp">${escapeHtml(m.otp)}</span></div>
      <div><small data-testid="mail-created-at">${escapeHtml(m.createdAt)}</small></div>
    </li>`
    )
    .join('');

  res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><title>Hộp thư test</title>
<style>body{font-family:Arial,sans-serif;max-width:720px;margin:24px auto}.mail{border:1px solid #ccc;border-radius:6px;padding:10px;margin:8px 0;list-style:none}ul{padding:0}</style>
</head>
<body>
  <h1 data-testid="mailbox-title">Hộp thư test (chỉ dùng cho kiểm thử)</h1>
  <p data-testid="mailbox-count">Số thư: ${mailbox.listMessages().length}</p>
  <ul data-testid="mail-list">${items || '<li data-testid="mailbox-empty">Chưa có thư.</li>'}</ul>
</body>
</html>`);
});

// JSON API: /api/v1/dev/mailbox
const apiRouter = express.Router();
apiRouter.get('/', (req, res) => {
  if (typeof req.query.to !== 'string' || !req.query.to.trim()) {
    return res.status(400).json({ success: false, message: 'Thiếu tham số to.' });
  }
  const mail = mailbox.latestFor(req.query.to);
  if (!mail) {
    return res.status(404).json({ success: false, message: 'Không có thư cho email này.' });
  }
  return res.status(200).json({ success: true, data: mail });
});
apiRouter.delete('/', (_req, res) => {
  mailbox.clearMessages();
  return res.status(200).json({ success: true, message: 'Đã xóa hộp thư.' });
});

module.exports = { pageRouter, apiRouter };
