const { body, validationResult } = require('express-validator');
const { getAppVersion } = require('../config/appConfig');

const ROLE_REQUIRED_MESSAGE = 'Vui lòng chọn vai trò Freelancer hoặc User.';
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const STRONG_PASSWORD_MESSAGE = 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và chữ số.';

function normalizeFullName(value) {
  if (typeof value !== 'string') return value;
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return value;
  return value.trim().toLowerCase();
}

const validateRegister = [
  body('role')
    .isString()
    .withMessage(ROLE_REQUIRED_MESSAGE)
    .bail()
    .trim()
    .toLowerCase()
    .isIn(['freelancer', 'user'])
    .withMessage(ROLE_REQUIRED_MESSAGE),

  body('fullName')
    .isString()
    .withMessage('Họ và tên phải là chuỗi ký tự hợp lệ.')
    .bail()
    .customSanitizer(normalizeFullName)
    .notEmpty()
    .withMessage('Họ và tên không được để trống.')
    .isLength({ max: 100 })
    .withMessage('Họ và tên không được vượt quá 100 ký tự.'),

  body('email')
    .isString()
    .withMessage('Email phải là chuỗi ký tự hợp lệ.')
    .bail()
    .customSanitizer(normalizeEmail)
    .notEmpty()
    .withMessage('Email không được để trống.')
    .isLength({ max: 254 })
    .withMessage('Email không được vượt quá 254 ký tự.')
    .isEmail()
    .withMessage('Email không đúng định dạng.'),

  body('password')
    .isString()
    .withMessage('Mật khẩu phải là chuỗi ký tự hợp lệ.')
    .bail()
    .notEmpty()
    .withMessage('Mật khẩu không được để trống.')
    .isLength({ min: 8 })
    .withMessage('Mật khẩu phải có ít nhất 8 ký tự.')
    .custom((value) => {
      if (Buffer.byteLength(value, 'utf8') > 72) {
        throw new Error('Mật khẩu không được vượt quá 72 byte.');
      }
      return true;
    })
    .custom((value) => {
      // v3 only: require upper, lower and digit (length rule above still reports first)
      if (getAppVersion() === 'v3' && !STRONG_PASSWORD_REGEX.test(value)) {
        throw new Error(STRONG_PASSWORD_MESSAGE);
      }
      return true;
    }),

  body('confirmPassword')
    .isString()
    .withMessage('Nhập lại mật khẩu phải là chuỗi ký tự hợp lệ.')
    .bail()
    .notEmpty()
    .withMessage('Vui lòng nhập lại mật khẩu.')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Mật khẩu nhập lại không khớp.');
      }
      return true;
    }),

  body('acceptTerms').custom((value) => {
    if (value !== true) {
      throw new Error('Bạn phải đồng ý với điều khoản sử dụng.');
    }
    return true;
  }),
];

const validateVerifyOtp = [
  body('email')
    .isString()
    .withMessage('Email phải là chuỗi ký tự hợp lệ.')
    .bail()
    .customSanitizer(normalizeEmail)
    .notEmpty()
    .withMessage('Email không được để trống.')
    .isEmail()
    .withMessage('Email không đúng định dạng.'),

  body('otp')
    .isString()
    .withMessage('Mã OTP phải là chuỗi 6 chữ số.')
    .bail()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Mã OTP phải gồm đúng 6 chữ số.'),
];

const validateResendOtp = [
  body('email')
    .isString()
    .withMessage('Email phải là chuỗi ký tự hợp lệ.')
    .bail()
    .customSanitizer(normalizeEmail)
    .notEmpty()
    .withMessage('Email không được để trống.')
    .isEmail()
    .withMessage('Email không đúng định dạng.'),
];

const validateLogin = [
  body('email')
    .isString()
    .withMessage('Email phải là chuỗi ký tự hợp lệ.')
    .bail()
    .customSanitizer(normalizeEmail)
    .notEmpty()
    .withMessage('Email không được để trống.')
    .isEmail()
    .withMessage('Email không đúng định dạng.'),

  body('password')
    .isString()
    .withMessage('Mật khẩu phải là chuỗi ký tự hợp lệ.')
    .bail()
    .notEmpty()
    .withMessage('Mật khẩu không được để trống.')
    .custom((value) => {
      if (Buffer.byteLength(value, 'utf8') > 72) {
        throw new Error('Email hoặc mật khẩu không chính xác.');
      }
      return true;
    }),
];

function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const seenFields = new Set();
  const errors = [];

  for (const err of result.array()) {
    const field = err.path || 'unknown';
    if (!seenFields.has(field)) {
      seenFields.add(field);
      errors.push({
        field,
        message: err.msg,
      });
    }
  }

  return res.status(400).json({
    success: false,
    message: 'Dữ liệu đầu vào không hợp lệ.',
    errors,
  });
}

module.exports = {
  validateRegister,
  validateVerifyOtp,
  validateResendOtp,
  validateLogin,
  handleValidationErrors,
};
