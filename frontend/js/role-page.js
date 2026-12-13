(function initRolePage() {
  const { apiRequest } = window.AppConfig;
  const endpoint = document.body.getAttribute('data-endpoint');

  function show(id) {
    document.getElementById('page-loading').classList.add('hidden');
    document.getElementById(id).classList.remove('hidden');
  }

  async function load() {
    try {
      const result = await apiRequest(endpoint, { method: 'GET' });
      const body = result.data || {};

      if (result.status === 401) {
        window.location.replace('login.html');
        return;
      }
      if (result.status === 403) {
        show('access-denied');
        window.alert(body.message || 'Bạn không có quyền truy cập trang này.');
        return;
      }
      if (result.status === 404) {
        show('not-found');
        window.alert(body.message || 'Không tìm thấy trang yêu cầu.');
        return;
      }
      if (!result.ok || !body.success) {
        const msg = body.message || 'Đã xảy ra lỗi. Vui lòng thử lại sau.';
        document.getElementById('page-error').textContent = msg;
        show('page-error');
        window.alert(msg);
        return;
      }

      const list = document.getElementById('page-items');
      (body.data && body.data.items ? body.data.items : []).forEach((item) => {
        const li = document.createElement('li');
        li.setAttribute('data-testid', 'page-item');
        li.textContent = item.status ? `${item.title} — ${item.status}` : `${item.title} — ${item.price.toLocaleString('vi-VN')} đ`;
        list.appendChild(li);
      });
      show('page-content');
    } catch (_error) {
      const msg = 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
      document.getElementById('page-error').textContent = msg;
      show('page-error');
      window.alert(msg);
    }
  }

  load();
})();
