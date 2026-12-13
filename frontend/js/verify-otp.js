(function initVerifyOtpPage() {
  const {
    ready,
    apiRequest,
    normalizeEmail,
    isValidEmail,
    setButtonLoading,
    showAlert,
    hideAlert,
  } = window.AppConfig;

  const form = document.getElementById('verify-otp-form');
  const alertEl = document.getElementById('form-alert');
  const emailDisplayEl = document.getElementById('otp-email-display');
  const emailFallbackGroup = document.getElementById('email-fallback-group');
  const emailInput = document.getElementById('verify-email');
  const otpInput = document.getElementById('otp');
  const errorEmailEl = document.getElementById('error-email');
  const errorOtpEl = document.getElementById('error-otp');
  const verifySubmitBtn = document.getElementById('verify-submit-btn');
  const resendBtn = document.getElementById('resend-otp-btn');
  const resendBtnText = document.getElementById('resend-btn-text');

  let countdownTimer = null;
  let otpCooldownSeconds = 60;
  const RESEND_LABEL = 'Gửi lại mã';

  ready.then((cfg) => {
    otpCooldownSeconds = cfg.otpResendCooldownSeconds;
    // v1 has no OTP flow
    if (cfg.version === 'v1') {
      form.classList.add('hidden');
      document.getElementById('resend-section').classList.add('hidden');
      document.querySelector('.auth-header').classList.add('hidden');
      document.getElementById('not-found').classList.remove('hidden');
      return;
    }
    document.getElementById('otp-hint').textContent =
      `Mã OTP có hiệu lực trong 5 phút và tối đa ${cfg.otpMaxAttempts} lần nhập sai.`;
  });

  const verifyNotice = sessionStorage.getItem('verifyNotice');
  if (verifyNotice) {
    showAlert(alertEl, verifyNotice, 'success');
    sessionStorage.removeItem('verifyNotice');
  }

  function resolveInitialEmail() {
    const params = new URLSearchParams(window.location.search);
    const queryEmail = normalizeEmail(params.get('email'));
    const storedEmail = normalizeEmail(sessionStorage.getItem('pendingVerificationEmail'));
    return queryEmail || storedEmail;
  }

  let targetEmail = resolveInitialEmail();

  if (targetEmail) {
    emailDisplayEl.textContent = targetEmail;
    emailInput.value = targetEmail;
    sessionStorage.setItem('pendingVerificationEmail', targetEmail);
  } else {
    emailDisplayEl.textContent = '(chưa xác định)';
    emailFallbackGroup.classList.remove('hidden');
  }

  function getActiveEmail() {
    if (emailFallbackGroup.classList.contains('hidden')) {
      return targetEmail;
    }
    return normalizeEmail(emailInput.value);
  }

  function startCooldown(seconds) {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }

    let remaining = Math.max(0, Math.ceil(Number(seconds) || 0));
    if (remaining <= 0) {
      resendBtnText.textContent = RESEND_LABEL;
      return;
    }

    const until = Date.now() + remaining * 1000;
    sessionStorage.setItem('otpCooldownUntil', String(until));

    // Button stays clickable so an early click shows the backend cooldown message
    resendBtnText.textContent = `${RESEND_LABEL} (${remaining}s)`;

    countdownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        sessionStorage.removeItem('otpCooldownUntil');
        resendBtnText.textContent = RESEND_LABEL;
      } else {
        resendBtnText.textContent = `${RESEND_LABEL} (${remaining}s)`;
      }
    }, 1000);
  }

  const savedCooldownUntil = Number(sessionStorage.getItem('otpCooldownUntil') || 0);
  if (savedCooldownUntil > Date.now()) {
    const remainingSeconds = Math.ceil((savedCooldownUntil - Date.now()) / 1000);
    startCooldown(remainingSeconds);
  }

  otpInput.addEventListener('input', () => {
    const digitsOnly = otpInput.value.replace(/\D/g, '').slice(0, 6);
    if (otpInput.value !== digitsOnly) {
      otpInput.value = digitsOnly;
    }
    errorOtpEl.textContent = '';
    otpInput.classList.remove('is-invalid');
  });

  emailInput.addEventListener('input', () => {
    errorEmailEl.textContent = '';
    emailInput.classList.remove('is-invalid');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAlert(alertEl);
    errorEmailEl.textContent = '';
    errorOtpEl.textContent = '';
    emailInput.classList.remove('is-invalid');
    otpInput.classList.remove('is-invalid');

    const email = getActiveEmail();
    const otp = otpInput.value.trim();
    const validationMessages = [];
    let isValid = true;

    if (!email || !isValidEmail(email)) {
      const msg = 'Vui lòng nhập email hợp lệ.';
      emailFallbackGroup.classList.remove('hidden');
      errorEmailEl.textContent = msg;
      emailInput.classList.add('is-invalid');
      validationMessages.push(msg);
      isValid = false;
    }

    if (!otp) {
      const msg = 'Vui lòng nhập mã OTP.';
      errorOtpEl.textContent = msg;
      otpInput.classList.add('is-invalid');
      validationMessages.push(msg);
      isValid = false;
    } else if (!/^\d{6}$/.test(otp)) {
      const msg = 'Mã OTP phải gồm đúng 6 chữ số.';
      errorOtpEl.textContent = msg;
      otpInput.classList.add('is-invalid');
      validationMessages.push(msg);
      isValid = false;
    }

    if (!isValid) {
      return;
    }

    setButtonLoading(verifySubmitBtn, true, 'Đang xác thực...', 'Xác nhận');

    try {
      const result = await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });

      const body = result.data || {};

      if (result.ok && body.success) {
        sessionStorage.removeItem('pendingVerificationEmail');
        sessionStorage.removeItem('otpCooldownUntil');
        sessionStorage.setItem('loginNotice', body.message || 'Xác thực email thành công.');
        showAlert(alertEl, body.message || 'Xác thực email thành công.', 'success');
        setTimeout(() => {
          window.location.href = 'login.html';
        }, 1200);
        return;
      }

      if (Array.isArray(body.errors) && body.errors.length > 0) {
        body.errors.forEach((err) => {
          if (err.field === 'otp') {
            errorOtpEl.textContent = err.message;
            otpInput.classList.add('is-invalid');
          } else if (err.field === 'email') {
            emailFallbackGroup.classList.remove('hidden');
            errorEmailEl.textContent = err.message;
            emailInput.classList.add('is-invalid');
          }
        });
      }

      showAlert(alertEl, body.message || 'Xác thực OTP thất bại.', 'error');
    } catch (error) {
      showAlert(alertEl, 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.', 'error');
    } finally {
      setButtonLoading(verifySubmitBtn, false, 'Đang xác thực...', 'Xác nhận');
    }
  });

  resendBtn.addEventListener('click', async () => {
    hideAlert(alertEl);
    const email = getActiveEmail();

    if (!email || !isValidEmail(email)) {
      const msg = 'Vui lòng nhập email hợp lệ để gửi lại mã OTP.';
      emailFallbackGroup.classList.remove('hidden');
      errorEmailEl.textContent = msg;
      emailInput.classList.add('is-invalid');
      return;
    }

    setButtonLoading(resendBtn, true, 'Đang gửi lại...', RESEND_LABEL);

    try {
      const result = await apiRequest('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });

      const body = result.data || {};

      if (result.ok && body.success) {
        targetEmail = email;
        emailDisplayEl.textContent = email;
        sessionStorage.setItem('pendingVerificationEmail', email);
        showAlert(alertEl, body.message || 'Mã OTP mới đã được gửi đến email của bạn.', 'success');
        otpInput.value = '';
        otpInput.focus();
        startCooldown(otpCooldownSeconds);
        return;
      }

      if (result.status === 429 && body.data && typeof body.data.retryAfterSeconds === 'number') {
        startCooldown(body.data.retryAfterSeconds);
      }

      showAlert(alertEl, body.message || 'Không thể gửi lại mã OTP.', 'error');
    } catch (error) {
      showAlert(alertEl, 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.', 'error');
    } finally {
      const spinner = resendBtn.querySelector('.btn-spinner');
      if (spinner) {
        spinner.classList.add('hidden');
      }
      resendBtn.disabled = false;
      if (!countdownTimer) {
        resendBtnText.textContent = RESEND_LABEL;
      }
    }
  });
})();
