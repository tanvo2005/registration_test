const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const EmailOTP = require('../models/EmailOTP');
const { sendOtpEmail } = require('../services/emailService');
const { getAppVersion } = require('../config/appConfig');
const {
  getOtpMaxAttempts,
  verifyOtpHash,
  checkResendLimits,
  issueOtpForEmail,
  rollbackOtp,
} = require('../services/otpService');
const {
  AUTH_COOKIE_NAME,
  getJwtSecret,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
} = require('../middleware/authMiddleware');

const BCRYPT_SALT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = '$2a$12$CwTycUXWue0Thq9StjUM0uJ8h7Z3x3l7N6r8Y9Q1p2L3m4N5o6P7q';

async function register(req, res, next) {
  let issuedOtpDocId = null;

  try {
    const { fullName, email, password, role } = req.body;

    const existingUser = await User.findOne({ email }).select(
      '+otpResendCount +otpResendWindowStart +lastOtpSentAt'
    );

    // v1: no OTP, account is active immediately
    if (getAppVersion() === 'v1') {
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Email đã được sử dụng.',
        });
      }
      const activeUser = await User.create({
        fullName,
        email,
        password: await bcrypt.hash(password, BCRYPT_SALT_ROUNDS),
        role,
        isVerified: true,
        status: 'active',
      });
      return res.status(201).json({
        success: true,
        message: 'Đăng ký thành công.',
        data: {
          email: activeUser.email,
          role: activeUser.role,
          status: activeUser.status,
        },
      });
    }

    if (existingUser && existingUser.isVerified) {
      return res.status(409).json({
        success: false,
        message: 'Email đã được sử dụng.',
      });
    }

    let limitState = {
      allowed: true,
      nextResendCount: 0,
      nextWindowStart: null,
    };

    if (existingUser && !existingUser.isVerified) {
      limitState = checkResendLimits(existingUser, { isResend: Boolean(existingUser.lastOtpSentAt) });
      if (!limitState.allowed) {
        return res.status(429).json({
          success: false,
          message: limitState.message,
          data: {
            retryAfterSeconds: limitState.retryAfterSeconds,
          },
        });
      }
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    let user;
    if (existingUser && !existingUser.isVerified) {
      existingUser.fullName = fullName;
      existingUser.role = role;
      existingUser.password = hashedPassword;
      existingUser.status = 'pending';
      user = await existingUser.save();
    } else {
      user = await User.create({
        fullName,
        email,
        password: hashedPassword,
        role,
        isVerified: false,
        status: 'pending',
      });
    }

    const { otp, otpDoc } = await issueOtpForEmail(email, limitState.nextResendCount);
    issuedOtpDocId = otpDoc._id;

    await sendOtpEmail({
      to: user.email,
      fullName: user.fullName,
      otp,
    });

    user.lastOtpSentAt = new Date();
    user.otpResendCount = limitState.nextResendCount;
    user.otpResendWindowStart = limitState.nextWindowStart;
    await user.save();

    return res.status(201).json({
      success: true,
      message: 'Mã OTP đã được gửi đến email của bạn.',
      data: {
        email: user.email,
        role: user.role,
        status: user.status,
      },
    });
  } catch (error) {
    if (issuedOtpDocId) {
      await rollbackOtp(issuedOtpDocId).catch(() => { });
    }
    return next(error);
  }
}

async function verifyOtp(req, res, next) {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ email }).select(
      '+otpResendCount +otpResendWindowStart +lastOtpSentAt'
    );

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Không tìm thấy yêu cầu xác thực hợp lệ.',
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email này đã được xác thực trước đó. Vui lòng đăng nhập.',
      });
    }

    const otpRecord = await EmailOTP.findOne({ email, isUsed: false }).select('+otpHash');

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Không tìm thấy mã OTP hợp lệ hoặc mã đã được sử dụng. Vui lòng yêu cầu gửi lại mã.',
      });
    }

    if (new Date() > new Date(otpRecord.expiresAt)) {
      otpRecord.isUsed = true;
      await otpRecord.save();
      return res.status(400).json({
        success: false,
        message: 'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
      });
    }

    const maxAttempts = getOtpMaxAttempts();
    const lockedMessage = `Bạn đã nhập sai OTP quá ${maxAttempts} lần. Mã OTP đã bị vô hiệu hóa, vui lòng yêu cầu gửi lại mã mới.`;

    if (otpRecord.attempts >= maxAttempts) {
      otpRecord.isUsed = true;
      await otpRecord.save();
      return res.status(429).json({
        success: false,
        message: lockedMessage,
      });
    }

    const isMatch = verifyOtpHash(email, otp, otpRecord.otpHash);

    if (!isMatch) {
      otpRecord.attempts += 1;

      if (otpRecord.attempts >= maxAttempts) {
        otpRecord.isUsed = true;
        await otpRecord.save();
        return res.status(429).json({
          success: false,
          message: lockedMessage,
        });
      }

      await otpRecord.save();
      const remaining = maxAttempts - otpRecord.attempts;
      return res.status(400).json({
        success: false,
        message: `Mã OTP không chính xác. Bạn còn ${remaining} lần thử.`,
      });
    }

    otpRecord.isUsed = true;
    await otpRecord.save();

    user.isVerified = true;
    user.status = 'active';
    user.otpResendCount = 0;
    user.otpResendWindowStart = null;
    user.lastOtpSentAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Xác thực email thành công.',
    });
  } catch (error) {
    return next(error);
  }
}

async function resendOtp(req, res, next) {
  let issuedOtpDocId = null;
  const neutralMessage = 'Nếu email đang chờ xác thực, mã OTP mới đã được gửi.';

  try {
    const { email } = req.body;

    const user = await User.findOne({ email }).select(
      '+otpResendCount +otpResendWindowStart +lastOtpSentAt'
    );

    if (!user || user.isVerified) {
      return res.status(200).json({
        success: true,
        message: neutralMessage,
      });
    }

    const limitState = checkResendLimits(user, { isResend: true });
    if (!limitState.allowed) {
      return res.status(429).json({
        success: false,
        message: limitState.message,
        data: {
          retryAfterSeconds: limitState.retryAfterSeconds,
        },
      });
    }

    const { otp, otpDoc } = await issueOtpForEmail(email, limitState.nextResendCount);
    issuedOtpDocId = otpDoc._id;

    await sendOtpEmail({
      to: user.email,
      fullName: user.fullName,
      otp,
    });

    user.lastOtpSentAt = new Date();
    user.otpResendCount = limitState.nextResendCount;
    user.otpResendWindowStart = limitState.nextWindowStart;
    await user.save();

    return res.status(200).json({
      success: true,
      message: neutralMessage,
    });
  } catch (error) {
    if (issuedOtpDocId) {
      await rollbackOtp(issuedOtpDocId).catch(() => { });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const genericAuthError = 'Email hoặc mật khẩu không chính xác.';

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      return res.status(401).json({
        success: false,
        message: genericAuthError,
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: genericAuthError,
      });
    }

    if (getAppVersion() !== 'v1' && !user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản chưa xác thực email. Vui lòng xác thực OTP trước khi đăng nhập.',
        data: {
          code: 'EMAIL_NOT_VERIFIED',
          email: user.email,
        },
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản hiện không ở trạng thái được phép đăng nhập.',
      });
    }

    const token = jwt.sign(
      {
        sub: user._id.toString(),
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      getJwtSecret(),
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '1d',
      }
    );

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công.',
      data: {
        user: {
          id: user._id.toString(),
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          status: user.status,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });

    res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Đăng xuất thành công.',
    });
  } catch (error) {
    return next(error);
  }
}

async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Lấy thông tin tài khoản thành công.',
    data: {
      user: req.user,
    },
  });
}

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  login,
  logout,
  getMe,
};
