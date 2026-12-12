const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Họ và tên là bắt buộc'],
      trim: true,
      maxlength: [100, 'Họ và tên không được vượt quá 100 ký tự'],
    },
    email: {
      type: String,
      required: [true, 'Email là bắt buộc'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email không được vượt quá 254 ký tự'],
    },
    password: {
      type: String,
      required: [true, 'Mật khẩu là bắt buộc'],
      // Security: never include password hash in queries by default
      select: false,
    },
    role: {
      type: String,
      required: [true, 'Vai trò là bắt buộc'],
      enum: {
        values: ['freelancer', 'user'],
        message: 'Vai trò chỉ nhận freelancer hoặc user',
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['pending', 'active'],
      default: 'pending',
    },
    // Security: incremented on logout to invalidate previously issued JWTs server-side
    tokenVersion: {
      type: Number,
      default: 0,
    },
    // Internal OTP resend tracking (persists even after MongoDB TTL removes expired EmailOTP docs)
    otpResendCount: {
      type: Number,
      default: 0,
      select: false,
    },
    otpResendWindowStart: {
      type: Date,
      default: null,
      select: false,
    },
    lastOtpSentAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

// Explicit unique index on normalized email
userSchema.index({ email: 1 }, { unique: true });

// Security: strip sensitive fields whenever a User document is serialized to JSON
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.tokenVersion;
    delete ret.otpResendCount;
    delete ret.otpResendWindowStart;
    delete ret.lastOtpSentAt;
    delete ret.__v;
    return ret;
  },
});

const User = mongoose.model('User', userSchema);

module.exports = User;
