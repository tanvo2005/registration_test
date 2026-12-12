const mongoose = require('mongoose');

const emailOtpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
      // Security: never expose otpHash by default
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    resendCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isUsed: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'email_otps',
  }
);

// TTL index for automatic cleanup of expired OTP documents (Backend still checks expiresAt explicitly)
emailOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Enforce at most one active (isUsed: false) OTP per email at the database level
emailOtpSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { isUsed: false },
  }
);

emailOtpSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.otpHash;
    delete ret.__v;
    return ret;
  },
});

const EmailOTP = mongoose.model('EmailOTP', emailOtpSchema);

module.exports = EmailOTP;

