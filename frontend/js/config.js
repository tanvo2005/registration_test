(function initAppConfig() {
  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.protocol === 'file:';

  /**
   * Update PRODUCTION_API_BASE_URL after deploying Backend to Render.
   * Example: 'https://registration-test-api.onrender.com/api/v1'
   */
  const PRODUCTION_API_BASE_URL = 'https://your-render-backend.onrender.com/api/v1';
  const LOCAL_API_BASE_URL = 'http://localhost:5000/api/v1';

  const API_BASE_URL = isLocalHost ? LOCAL_API_BASE_URL : PRODUCTION_API_BASE_URL;

  /**
   * Wrapper around fetch for communicating with the Backend API.
   * - Always sends credentials: 'include' for HttpOnly JWT cookie.
   * - Includes X-Requested-With header as defense-in-depth alongside Origin/Referer CSRF check.
   */
  async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options.headers || {}),
    };

    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    }

    return {
      ok: response.ok,
      status: response.status,
      data,
    };
  }

  /**
   * Normalize email: trim and lowercase.
   */
  function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
  }

  /**
   * Normalize full name: trim and collapse consecutive whitespace.
   */
  function normalizeFullName(value) {
    return String(value || '').trim().replace(/\s+/g, ' ');
  }

  /**
   * Compute UTF-8 byte length (important for bcrypt 72-byte limit).
   */
  function getUtf8ByteLength(str) {
    return new TextEncoder().encode(String(str || '')).length;
  }

  /**
   * Basic email format validation on client (Backend always re-validates).
   */
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * Toggle button loading state and disable to prevent duplicate submissions.
   */
  function setButtonLoading(button, isLoading, loadingText, defaultText) {
    if (!button) return;
    const spinner = button.querySelector('.btn-spinner');
    const textEl = button.querySelector('.btn-text');

    button.disabled = isLoading;
    if (spinner) {
      spinner.classList.toggle('hidden', !isLoading);
    }
    if (textEl) {
      textEl.textContent = isLoading ? loadingText : defaultText;
    }
  }

  /**
   * Display an alert banner safely using textContent (XSS-safe)
   * and show a browser alert() dialog for all user notifications.
   */
  function showAlert(alertEl, message, type) {
    const text = String(message || '').trim();
    if (alertEl) {
      alertEl.textContent = text;
      alertEl.className = `alert alert-${type}`;
    }
    if (text) {
      window.alert(text);
    }
  }

  function hideAlert(alertEl) {
    if (!alertEl) return;
    alertEl.textContent = '';
    alertEl.className = 'alert hidden';
  }

  /**
   * Attach show/hide password toggles to all .toggle-password-btn elements.
   */
  function initPasswordToggles() {
    const buttons = document.querySelectorAll('.toggle-password-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const input = document.getElementById(targetId);
        if (!input) return;

        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.textContent = isHidden ? 'Ẩn' : 'Hiện';
        btn.setAttribute('aria-pressed', String(isHidden));
        btn.setAttribute('aria-label', isHidden ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu');
      });
    });
  }

  /**
   * Fetch backend runtime config once ({ version, otpResendCooldownSeconds, otpMaxAttempts }).
   * Falls back to v3 defaults if the backend is unreachable.
   */
  const ready = apiRequest('/config', { method: 'GET' })
    .then((result) => {
      const body = result.data || {};
      return {
        version: body.version || 'v3',
        otpResendCooldownSeconds: Number(body.otpResendCooldownSeconds) || 60,
        otpMaxAttempts: Number(body.otpMaxAttempts) || 5,
      };
    })
    .catch(() => ({ version: 'v3', otpResendCooldownSeconds: 60, otpMaxAttempts: 3 }));

  function fillVersionFooter(cfg) {
    document.querySelectorAll('[data-testid="app-version"]').forEach((el) => {
      el.textContent = `Phiên bản: ${cfg.version}`;
    });
  }

  ready.then((cfg) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => fillVersionFooter(cfg));
    } else {
      fillVersionFooter(cfg);
    }
  });

  window.AppConfig = {
    ready,
    API_BASE_URL,
    apiRequest,
    normalizeEmail,
    normalizeFullName,
    getUtf8ByteLength,
    isValidEmail,
    setButtonLoading,
    showAlert,
    hideAlert,
    initPasswordToggles,
  };
})();
