(function initDashboardPage() {
  const { ready, apiRequest, setButtonLoading, showAlert, hideAlert } = window.AppConfig;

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

  // v3: only the button for the user's own role exists in the DOM
  function renderRoleActions(version, role) {
    if (version !== 'v3') return;
    const actions = {
      freelancer: { href: 'freelancer-services.html', testid: 'btn-freelancer-services', label: 'Dịch vụ của tôi' },
      user: { href: 'client-requests.html', testid: 'btn-client-requests', label: 'Yêu cầu của tôi' },
    };
    const action = actions[role];
    if (!action) return;
    const link = document.createElement('a');
    link.href = action.href;
    link.id = action.testid;
    link.className = 'btn btn-primary';
    link.setAttribute('data-testid', action.testid);
    link.textContent = action.label;
    document.getElementById('role-actions').appendChild(link);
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

      const { version } = await ready;
      renderRoleActions(version, user.role);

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
