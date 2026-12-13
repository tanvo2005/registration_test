(function initLoginPage() {
  const {
    apiRequest,
    normalizeEmail,
    isValidEmail,
    setButtonLoading,
    showAlert,
    hideAlert,
    initPasswordToggles,
  } = window.AppConfig;

  const form = document.getElementById('login-form');
  const alertEl = document.getElementById('form-alert');
  const submitBtn = document.getElementById('login-submit-btn');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const errorEmailEl = document.getElementById('error-email');
  const errorPasswordEl = document.getElementById('error-password');

  initPasswordToggles();

  const notice = sessionStorage.getItem('loginNotice');
  if (notice) {
    showAlert(alertEl, notice, 'success');
    sessionStorage.removeItem('loginNotice');
  }

  function clearErrors() {
    hideAlert(alertEl);
    errorEmailEl.textContent = '';
    errorPasswordEl.textContent = '';
    emailInput.classList.remove('is-invalid');
    passwordInput.classList.remove('is-invalid');
  }

  emailInput.addEventListener('input', () => {
    errorEmailEl.textContent = '';
    emailInput.classList.remove('is-invalid');
  });

  passwordInput.addEventListener('input', () => {
    errorPasswordEl.textContent = '';
    passwordInput.classList.remove('is-invalid');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const email = normalizeEmail(emailInput.value);
    const password = passwordInput.value;
    const validationMessages = [];
    let isValid = true;

    if (!email) {
      const msg = 'Email không được để trống.';
      errorEmailEl.textContent = msg;
      emailInput.classList.add('is-invalid');
      validationMessages.push(msg);
      isValid = false;
    } else if (!isValidEmail(email)) {
      const msg = 'Email không đúng định dạng.';
      errorEmailEl.textContent = msg;
      emailInput.classList.add('is-invalid');
      validationMessages.push(msg);
      isValid = false;
    }

    if (!password) {
      const msg = 'Mật khẩu không được để trống.';
      errorPasswordEl.textContent = msg;
      passwordInput.classList.add('is-invalid');
      validationMessages.push(msg);
      isValid = false;
    }

    if (!isValid) {
      window.alert(validationMessages.join('\n'));
      return;
    }

    setButtonLoading(submitBtn, true, 'Đang đăng nhập...', 'Đăng nhập');

    try {
      const result = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      const body = result.data || {};

      if (result.ok && body.success) {
        showAlert(alertEl, 'Đăng nhập thành công! Đang chuyển trang...', 'success');
        window.location.href = 'dashboard.html';
        return;
      }

      if (result.status === 403 && body.data && body.data.code === 'EMAIL_NOT_VERIFIED') {
        sessionStorage.setItem('pendingVerificationEmail', email);
        showAlert(
          alertEl,
          body.message || 'Email chưa được xác thực. Đang chuyển sang trang xác thực OTP...',
          'warning'
        );
        window.location.href = `verify-otp.html?email=${encodeURIComponent(email)}`;
        return;
      }

      if (Array.isArray(body.errors) && body.errors.length > 0) {
        body.errors.forEach((err) => {
          if (err.field === 'email') {
            errorEmailEl.textContent = err.message;
            emailInput.classList.add('is-invalid');
          } else if (err.field === 'password') {
            errorPasswordEl.textContent = err.message;
            passwordInput.classList.add('is-invalid');
          }
        });
      }

      showAlert(alertEl, body.message || 'Email hoặc mật khẩu không chính xác.', 'error');
    } catch (error) {
      showAlert(alertEl, 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.', 'error');
    } finally {
      setButtonLoading(submitBtn, false, 'Đang đăng nhập...', 'Đăng nhập');
    }
  });
})();
