(function initDashboardPage() {
  const { apiRequest, setButtonLoading, showAlert, hideAlert } = window.AppConfig;

  const loadingEl = document.getElementById('dashboard-loading');
  const contentEl = document.getElementById('dashboard-content');
  const alertEl = document.getElementById('dashboard-alert');
  const fullNameEl = document.getElementById('user-fullname');
  const emailEl = document.getElementById('user-email');
  const roleEl = document.getElementById('user-role');
  const statusEl = document.getElementById('user-status');
  const logoutBtn = document.getElementById('logout-btn');

  function formatRoleLabel(role) {
    if (role === 'freelancer') return 'Freelancer';
    if (role === 'user') return 'User';
    return String(role || '—');
  }

  async function loadCurrentUser() {
    try {
      const result = await apiRequest('/auth/me', {
        method: 'GET',
      });

      const body = result.data || {};

      if (!result.ok || !body.success || !body.data || !body.data.user) {
        window.location.replace('login.html');
        return;
      }

      const { user } = body.data;
      // Use textContent strictly to prevent XSS
      fullNameEl.textContent = user.fullName || '—';
      emailEl.textContent = user.email || '—';
      roleEl.textContent = formatRoleLabel(user.role);
      statusEl.textContent = user.isVerified ? 'Đã xác thực' : 'Chưa xác thực';

      loadingEl.classList.add('hidden');
      contentEl.classList.remove('hidden');
    } catch (error) {
      window.location.replace('login.html');
    }
  }

  logoutBtn.addEventListener('click', async () => {
    hideAlert(alertEl);
    setButtonLoading(logoutBtn, true, 'Đang đăng xuất...', 'Đăng xuất');

    try {
      const result = await apiRequest('/auth/logout', {
        method: 'POST',
      });

      const body = result.data || {};

      if (result.ok && body.success) {
        sessionStorage.setItem('loginNotice', 'Bạn đã đăng xuất thành công.');
        window.location.replace('login.html');
        return;
      }

      showAlert(alertEl, body.message || 'Đăng xuất thất bại. Vui lòng thử lại.', 'error');
    } catch (error) {
      showAlert(alertEl, 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.', 'error');
    } finally {
      setButtonLoading(logoutBtn, false, 'Đang đăng xuất...', 'Đăng xuất');
    }
  });

  loadCurrentUser();
})();
