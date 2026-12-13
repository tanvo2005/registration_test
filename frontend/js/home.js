(function initHomePage() {
  // Easy-to-change brand name constant
  const BRAND_NAME = 'FreelanceHub';
  const AUTH_CHECK_TIMEOUT_MS = 5000;

  const { apiRequest } = window.AppConfig || {};

  const navToggle = document.getElementById('nav-toggle');
  const siteNav = document.getElementById('site-nav');
  const headerAuth = document.getElementById('header-auth');
  const authGuestEl = document.getElementById('auth-guest');
  const authUserEl = document.getElementById('auth-user');
  const headerUserNameEl = document.getElementById('header-user-name');
  const logoutBtn = document.getElementById('btn-logout');
  const heroSearchForm = document.getElementById('hero-search-form');
  const copyrightYearEl = document.getElementById('copyright-year');

  let isAuthenticated = false;

  // Apply brand name and current copyright year safely via textContent
  function initBrandingAndYear() {
    document.querySelectorAll('[data-brand-name]').forEach((el) => {
      el.textContent = BRAND_NAME;
    });
    if (copyrightYearEl) {
      copyrightYearEl.textContent = String(new Date().getFullYear());
    }
  }

  // Mobile navigation toggle with keyboard & ARIA support
  function initMobileMenu() {
    if (!navToggle || !siteNav) return;

    function closeMenu() {
      siteNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Mở menu điều hướng');
    }

    navToggle.addEventListener('click', () => {
      const isOpen = siteNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
      navToggle.setAttribute('aria-label', isOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng');
    });

    siteNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && siteNav.classList.contains('is-open')) {
        closeMenu();
        navToggle.focus();
      }
    });
  }

  // Update header & CTA links when user is authenticated
  function applyAuthenticatedUI(user) {
    isAuthenticated = true;

    if (headerUserNameEl) {
      // Security: always use textContent for server data
      headerUserNameEl.textContent = user.fullName || user.email || 'Bạn';
    }

    if (authGuestEl) authGuestEl.classList.add('hidden');
    if (authUserEl) authUserEl.classList.remove('hidden');

    // Redirect hero/role/bottom CTAs & category cards to dashboard.html
    document.querySelectorAll('[data-cta-role], [data-auth-redirect]').forEach((el) => {
      el.setAttribute('href', 'dashboard.html');
    });
  }

  function applyGuestUI() {
    isAuthenticated = false;
    if (authUserEl) authUserEl.classList.add('hidden');
    if (authGuestEl) authGuestEl.classList.remove('hidden');
  }

  // Check authentication state via GET /api/v1/auth/me with 5s timeout
  async function checkAuthState() {
    if (typeof apiRequest !== 'function') {
      applyGuestUI();
      if (headerAuth) headerAuth.classList.remove('auth-loading');
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AUTH_CHECK_TIMEOUT_MS);

    try {
      const result = await apiRequest('/auth/me', {
        method: 'GET',
        signal: controller.signal,
      });

      if (result.ok && result.data && result.data.success && result.data.data && result.data.data.user) {
        applyAuthenticatedUI(result.data.data.user);
      } else {
        applyGuestUI();
      }
    } catch (error) {
      // Do not alarm visitors on network/401 errors; log safely at warn level without sensitive data
      console.warn('[Home] Không thể kiểm tra trạng thái đăng nhập hiện tại.');
      applyGuestUI();
    } finally {
      clearTimeout(timeoutId);
      if (headerAuth) {
        headerAuth.classList.remove('auth-loading');
      }
    }
  }

  // Logout handler
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (typeof apiRequest !== 'function') return;

      logoutBtn.disabled = true;
      logoutBtn.textContent = 'Đang đăng xuất...';

      try {
        const result = await apiRequest('/auth/logout', { method: 'POST' });
        if (result.ok && result.data && result.data.success) {
          window.alert('Bạn đã đăng xuất thành công.');
        } else {
          window.alert((result.data && result.data.message) || 'Đăng xuất thất bại. Vui lòng thử lại.');
        }
      } catch (_error) {
        console.warn('[Home] Yêu cầu đăng xuất gặp sự cố kết nối.');
        window.alert('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
      } finally {
        window.location.href = 'index.html';
      }
    });
  }

  // Presentational search bar: navigate to dashboard (if logged in) or register (if guest)
  if (heroSearchForm) {
    heroSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      window.location.href = isAuthenticated ? 'dashboard.html' : 'register.html';
    });
  }

  initBrandingAndYear();
  initMobileMenu();
  checkAuthState();
})();
