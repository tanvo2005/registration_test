(function initRegisterPage() {
  const {
    ready,
    apiRequest,
    normalizeEmail,
    normalizeFullName,
    getUtf8ByteLength,
    isValidEmail,
    setButtonLoading,
    showAlert,
    hideAlert,
    initPasswordToggles,
  } = window.AppConfig;

  const form = document.getElementById('register-form');
  const alertEl = document.getElementById('form-alert');
  const submitBtn = document.getElementById('register-submit-btn');
  const termsCheckbox = document.getElementById('acceptTerms');
  const passwordHint = document.getElementById('password-hint');
  const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  let appVersion = 'v3';
  let otpCooldownSeconds = 60;
  let isRedirecting = false;

  ready.then((cfg) => {
    appVersion = cfg.version;
    otpCooldownSeconds = cfg.otpResendCooldownSeconds;
    if (appVersion === 'v3') {
      passwordHint.textContent = 'Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số; tối đa 72 byte.';
    }
  });

  // Submit is only enabled when terms are accepted
  function syncSubmitEnabled() {
    submitBtn.disabled = isRedirecting || !termsCheckbox.checked;
  }
  termsCheckbox.addEventListener('change', () => {
    setFieldError('acceptTerms', '');
    syncSubmitEnabled();
  });
  syncSubmitEnabled();

  const fields = {
    fullName: document.getElementById('fullName'),
    email: document.getElementById('email'),
    password: document.getElementById('password'),
    confirmPassword: document.getElementById('confirmPassword'),
  };

  const errorEls = {
    role: document.getElementById('error-role'),
    fullName: document.getElementById('error-fullName'),
    email: document.getElementById('error-email'),
    password: document.getElementById('error-password'),
    confirmPassword: document.getElementById('error-confirmPassword'),
    acceptTerms: document.getElementById('error-acceptTerms'),
  };

  initPasswordToggles();

  // Pre-select role from URL query (?role=freelancer or ?role=user only)
  (function applyRoleFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const roleParam = String(params.get('role') || '').trim().toLowerCase();
    if (roleParam === 'freelancer' || roleParam === 'user') {
      const radio = form.querySelector(`input[name="role"][value="${roleParam}"]`);
      if (radio) {
        radio.checked = true;
      }
    }
  })();

  function getSelectedRole() {
    const checked = form.querySelector('input[name="role"]:checked');
    return checked ? checked.value : '';
  }

  function setFieldError(fieldName, message) {
    const errEl = errorEls[fieldName];
    if (errEl) {
      errEl.textContent = message || '';
    }
    const input = fields[fieldName];
    if (input) {
      input.classList.toggle('is-invalid', Boolean(message));
    }
  }

  function clearAllErrors() {
    hideAlert(alertEl);
    Object.keys(errorEls).forEach((key) => setFieldError(key, ''));
  }

  function validateForm() {
    let isValid = true;
    const role = getSelectedRole();
    const fullName = normalizeFullName(fields.fullName.value);
    const email = normalizeEmail(fields.email.value);
    const password = fields.password.value;
    const confirmPassword = fields.confirmPassword.value;

    if (role !== 'freelancer' && role !== 'user') {
      setFieldError('role', 'Vui lòng chọn vai trò Freelancer hoặc User.');
      isValid = false;
    }

    if (!fullName) {
      setFieldError('fullName', 'Họ và tên không được để trống.');
      isValid = false;
    } else if (fullName.length > 100) {
      setFieldError('fullName', 'Họ và tên không được vượt quá 100 ký tự.');
      isValid = false;
    }

    if (!email) {
      setFieldError('email', 'Email không được để trống.');
      isValid = false;
    } else if (!isValidEmail(email)) {
      setFieldError('email', 'Email không đúng định dạng.');
      isValid = false;
    }

    if (!password) {
      setFieldError('password', 'Mật khẩu không được để trống.');
      isValid = false;
    } else if (password.length < 8) {
      setFieldError('password', 'Mật khẩu phải có ít nhất 8 ký tự.');
      isValid = false;
    } else if (getUtf8ByteLength(password) > 72) {
      setFieldError('password', 'Mật khẩu không được vượt quá 72 byte.');
      isValid = false;
    } else if (appVersion === 'v3' && !STRONG_PASSWORD_REGEX.test(password)) {
      setFieldError('password', 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và chữ số.');
      isValid = false;
    }

    if (!confirmPassword) {
      setFieldError('confirmPassword', 'Vui lòng nhập lại mật khẩu.');
      isValid = false;
    } else if (confirmPassword !== password) {
      setFieldError('confirmPassword', 'Mật khẩu nhập lại không khớp.');
      isValid = false;
    }

    if (!termsCheckbox.checked) {
      setFieldError('acceptTerms', 'Bạn phải đồng ý với điều khoản sử dụng.');
      isValid = false;
    }

    return {
      isValid,
      payload: {
        role,
        fullName,
        email,
        password,
        confirmPassword,
        acceptTerms: termsCheckbox.checked,
      },
    };
  }

  // Clear field errors on user input
  Object.keys(fields).forEach((key) => {
    fields[key].addEventListener('input', () => setFieldError(key, ''));
  });
  form.querySelectorAll('input[name="role"]').forEach((radio) => {
    radio.addEventListener('change', () => setFieldError('role', ''));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAllErrors();
    await ready;

    const { isValid, payload } = validateForm();
    if (!isValid) {
      return;
    }

    setButtonLoading(submitBtn, true, 'Đang đăng ký...', 'Đăng ký');

    try {
      const result = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const body = result.data || {};

      if (result.ok && body.success) {
        isRedirecting = true;
        showAlert(alertEl, body.message, 'success');
        // Keep the success message visible briefly so testers can assert it
        if (appVersion === 'v1') {
          sessionStorage.setItem('loginNotice', body.message);
          setTimeout(() => {
            window.location.href = 'login.html';
          }, 1200);
        } else {
          sessionStorage.setItem('pendingVerificationEmail', payload.email);
          sessionStorage.setItem('otpCooldownUntil', String(Date.now() + otpCooldownSeconds * 1000));
          sessionStorage.setItem('verifyNotice', body.message);
          setTimeout(() => {
            window.location.href = `verify-otp.html?email=${encodeURIComponent(payload.email)}`;
          }, 1200);
        }
        return;
      }

      // Map field-level validation errors from Backend
      if (Array.isArray(body.errors) && body.errors.length > 0) {
        body.errors.forEach((err) => {
          if (err.field && errorEls[err.field]) {
            setFieldError(err.field, err.message);
          }
        });
      }

      showAlert(alertEl, body.message || 'Đăng ký thất bại. Vui lòng kiểm tra lại thông tin.', 'error');
    } catch (error) {
      showAlert(
        alertEl,
        'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.',
        'error'
      );
    } finally {
      setButtonLoading(submitBtn, false, 'Đang đăng ký...', 'Đăng ký');
      syncSubmitEnabled();
    }
  });
})();
