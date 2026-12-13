const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  registerLimiter,
  verifyOtpLimiter,
  resendOtpLimiter,
  loginLimiter,
} = require('../middleware/securityMiddleware');
const {
  validateRegister,
  validateVerifyOtp,
  validateResendOtp,
  validateLogin,
  handleValidationErrors,
} = require('../middleware/validationMiddleware');
const { requireDatabaseConnection } = require('../middleware/errorMiddleware');
const { getAppVersion } = require('../config/appConfig');

const router = express.Router();

router.post(
  '/register',
  registerLimiter,
  requireDatabaseConnection,
  validateRegister,
  handleValidationErrors,
  authController.register
);

// v1 has no OTP: verify/resend routes are not registered (404)
if (getAppVersion() !== 'v1') {
router.post(
  '/verify-otp',
  verifyOtpLimiter,
  requireDatabaseConnection,
  validateVerifyOtp,
  handleValidationErrors,
  authController.verifyOtp
);

router.post(
  '/resend-otp',
  resendOtpLimiter,
  requireDatabaseConnection,
  validateResendOtp,
  handleValidationErrors,
  authController.resendOtp
);
}

router.post(
  '/login',
  loginLimiter,
  requireDatabaseConnection,
  validateLogin,
  handleValidationErrors,
  authController.login
);

router.post(
  '/logout',
  requireDatabaseConnection,
  requireAuth,
  authController.logout
);

router.get(
  '/me',
  requireDatabaseConnection,
  requireAuth,
  authController.getMe
);

module.exports = router;
