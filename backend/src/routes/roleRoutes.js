const express = require('express');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { requireDatabaseConnection } = require('../middleware/errorMiddleware');

// Sample data only (v3 role-based pages)
const SAMPLE_SERVICES = [
  { id: 'svc-1', title: 'Thiết kế logo', price: 500000 },
  { id: 'svc-2', title: 'Viết nội dung website', price: 800000 },
  { id: 'svc-3', title: 'Lập trình landing page', price: 2000000 },
];

const SAMPLE_REQUESTS = [
  { id: 'req-1', title: 'Cần thiết kế banner quảng cáo', status: 'Đang mở' },
  { id: 'req-2', title: 'Cần dịch tài liệu Anh - Việt', status: 'Đang xử lý' },
];

const router = express.Router();

router.get('/freelancer/services', requireDatabaseConnection, requireAuth, requireRole('freelancer'), (_req, res) =>
  res.status(200).json({ success: true, message: 'Dịch vụ của tôi', data: { items: SAMPLE_SERVICES } })
);

router.get('/client/requests', requireDatabaseConnection, requireAuth, requireRole('user'), (_req, res) =>
  res.status(200).json({ success: true, message: 'Yêu cầu của tôi', data: { items: SAMPLE_REQUESTS } })
);

module.exports = router;
