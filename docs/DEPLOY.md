# Hướng dẫn Deploy Staging (MongoDB Atlas + Mailtrap Sandbox + Render + Netlify)

> **Lưu ý về giao diện & giới hạn gói**: Giao diện dashboard, tên mục và giới hạn gói miễn phí của Render, Netlify, MongoDB Atlas và Mailtrap có thể thay đổi theo thời gian. Vui lòng đối chiếu thêm tài liệu chính thức của từng nhà cung cấp khi thao tác.

---

## 1. Kiến trúc Staging

```text
Trình duyệt / Selenium
   │  HTTPS (same-origin, cookie auth_token: HttpOnly; Secure; SameSite=Lax)
   ▼
Netlify (frontend/ tĩnh)
   │  netlify.toml proxy: /api/* -> https://<TEN-BACKEND>.onrender.com/api/:splat (status 200)
   ▼
Render Web Service (backend/, Node.js, Free plan, TRUST_PROXY_HOPS=2)
   ├──► MongoDB Atlas (database: registration_test_staging)
   └──► Mailtrap Email Sandbox HTTPS API (https://sandbox.api.mailtrap.io/api/send/<SANDBOX_ID>)
```

- **Vì sao dùng Mailtrap HTTPS API thay cho SMTP?**: Render gói Free chặn kết nối SMTP ra ngoài (cổng 25/465/587). Gửi qua HTTPS API (cổng 443) hoạt động ổn định và dễ đọc OTP tự động cho Selenium.
- **Vì sao dùng Netlify proxy `/api/*`?**: Trình duyệt thấy Frontend và `/api/*` thuộc **cùng một domain** (`https://<site>.netlify.app`), nên cookie `HttpOnly; Secure; SameSite=Lax` không bị chặn như cookie bên thứ ba trên Safari/Chrome ẩn danh.

---

## 2. Biến môi trường đặt ở đâu? (Render vs Netlify)

Frontend là HTML/CSS/JS tĩnh và gọi đường dẫn tương đối `/api/v1`, nên **không cần đặt biến môi trường bí mật nào trên Netlify** (chỉ thay `<TEN-BACKEND>` trong `netlify.toml`). Toàn bộ biến môi trường nằm trên **Render Dashboard**:

| Biến môi trường | Đặt ở đâu | Bắt buộc | Giá trị mẫu / Ghi chú |
|---|---|---|---|
| `NODE_ENV` | Render (`render.yaml`) | Có | `production` |
| `EMAIL_PROVIDER` | Render (`render.yaml`) | Có | `mailtrap_sandbox` |
| `JWT_EXPIRES_IN` | Render (`render.yaml`) | Có | `1d` |
| `APP_VERSION` | Render (`render.yaml`) | Có | `v2` (khớp SRS v1.0 & TC01–TC20; có thể đổi sang `v3`) |
| `TRUST_PROXY_HOPS` | Render (`render.yaml`) | Có | `2` (Netlify proxy → Render proxy → Express) |
| `OTP_TTL_SECONDS` | Render (`render.yaml`) | Không | `300` (5 phút; khi chạy test nhanh có thể tạm hạ) |
| `OTP_RESEND_COOLDOWN_SECONDS` | Render (`render.yaml`) | Không | `60` (khi chạy test nhanh có thể tạm hạ) |
| `RATE_LIMIT_DISABLED` | Render (`render.yaml`) | Không | `false` (chỉ bật `true` tạm thời khi chạy Selenium hàng loạt) |
| `MAIL_FROM_ADDRESS` | Render (`render.yaml`) | Có | `no-reply@registration-test.local` |
| `MONGODB_URI` | **Render Dashboard (Secret)** | Có | `mongodb+srv://<ATLAS_USER>:<ATLAS_PASSWORD>@<CLUSTER>/registration_test_staging?retryWrites=true&w=majority` |
| `JWT_SECRET` | **Render Dashboard (Secret)** | Có | Chuỗi hex 64 ký tự ngẫu nhiên mới |
| `OTP_SECRET` | **Render Dashboard (Secret)** | Có | Chuỗi hex 64 ký tự ngẫu nhiên mới (khác `JWT_SECRET`) |
| `MAILTRAP_API_TOKEN` | **Render Dashboard (Secret)** | Có | Token của Mailtrap Email Sandbox |
| `MAILTRAP_SANDBOX_ID` | **Render Dashboard (Secret)** | Có | ID Inbox/Sandbox trên Mailtrap |
| `CLIENT_ORIGIN` | **Render Dashboard** | Có | `https://<TEN-SITE>.netlify.app` (**không có `/` cuối**) |

---

## 3. Thứ tự Deploy khuyến nghị (Render TRƯỚC Netlify)

1. **MongoDB Atlas**: Tạo database user riêng cho staging (quyền `readWrite` trên `registration_test_staging`), mở Network Access `0.0.0.0/0`, tạo chuỗi `MONGODB_URI`.
2. **Mailtrap Email Sandbox**: Tạo inbox/sandbox, lấy `MAILTRAP_SANDBOX_ID` và `MAILTRAP_API_TOKEN`.
3. **Render (Deploy trước)**: Tạo Web Service (từ `render.yaml` hoặc thủ công với Root Directory `backend`, Start Command `node server.js`, Health Check `/health`), nhập các biến bí mật (`CLIENT_ORIGIN` có thể điền tạm rồi cập nhật ở bước 5), deploy và kiểm tra `GET https://<TEN-BACKEND>.onrender.com/health` trả `200` (`database: "connected"`).
4. **Netlify**: Sửa `<TEN-BACKEND>` trong `netlify.toml` thành tên service Render thật, commit & push lên GitHub, tạo site trên Netlify (Publish directory: `frontend`, Build command trống) → lấy URL `https://<TEN-SITE>.netlify.app`.
5. **Đồng bộ `CLIENT_ORIGIN`**: Quay lại Render cập nhật `CLIENT_ORIGIN=https://<TEN-SITE>.netlify.app` (không có `/` cuối) và redeploy.

---

## 4. Lưu ý kỹ thuật quan trọng trên Staging (P12 & P13)

### Rate Limit qua 2 lớp Proxy (P12)
- Khi request đi qua `Trình duyệt → Netlify proxy → Render proxy → Express`, `TRUST_PROXY_HOPS=2` giúp Express đọc đúng IP người dùng thay vì IP của Netlify proxy.
- **Cách xác minh an toàn (không log IP/PII)**: Mở DevTools → Network, gọi sai `POST /api/v1/auth/login` 2 lần trên Wi-Fi máy tính thấy header `RateLimit-Remaining` giảm (`14 → 13`); gọi 1 lần trên mạng 4G điện thoại thấy `RateLimit-Remaining` là `14` (độc lập).
- *(Cần đối chiếu tài liệu chính thức của Netlify và Render nếu số hop `X-Forwarded-For` thay đổi trong tương lai.)*

### Rủi ro Cold Start của Render Free & Timeout của Netlify Proxy (P13)
- Render gói Free sẽ "ngủ" sau khoảng 15 phút không có truy cập; lần đánh thức đầu tiên mất khoảng 30–50 giây.
- Netlify proxy có giới hạn timeout cho mỗi request chuyển tiếp *(thường khoảng 10–26 giây tùy cấu hình/gói — cần đối chiếu tài liệu chính thức của Netlify)*. Nếu Render đang ngủ, request đầu qua Netlify có thể nhận `502` hoặc `504`.
- **Cách giảm thiểu**: Trước khi test thủ công hoặc ở bước `beforeAll` của Selenium, hãy gọi thẳng `GET https://<TEN-BACKEND>.onrender.com/health` (với timeout 60–90 giây) để đánh thức Render trước, sau đó mới mở trang Netlify.

### Lưu ý cho Selenium & Postman trên Staging
- Đặt `FRONT_URL=https://<TEN-SITE>.netlify.app`.
- Khi Postman hoặc script gọi API thay đổi trạng thái (`POST`/`DELETE`) trực tiếp tới Render hoặc Netlify, **bắt buộc gửi header `Origin: https://<TEN-SITE>.netlify.app`** khớp với `CLIENT_ORIGIN` để không bị middleware CSRF chặn `403`.
- Lấy OTP tự động từ Mailtrap Sandbox API (tài liệu chính thức Mailtrap):
  - Danh sách thư: `GET https://mailtrap.io/api/accounts/<ACCOUNT_ID>/inboxes/<SANDBOX_ID>/messages` (header `Api-Token: <MAILTRAP_API_TOKEN>`).
  - Đọc nội dung text thuần: `GET https://mailtrap.io/api/accounts/<ACCOUNT_ID>/inboxes/<SANDBOX_ID>/messages/<MESSAGE_ID>/body.txt` → tách 6 chữ số bằng regex `\b\d{6}\b`.
  - Dọn sandbox trước mỗi lần chạy: `PATCH https://mailtrap.io/api/accounts/<ACCOUNT_ID>/inboxes/<SANDBOX_ID>/clean`.
- Dùng email mới/duy nhất (vd `test+<timestamp>@example.com`) cho mỗi test case.

---

## 5. Bảng xử lý lỗi thường gặp (Troubleshooting)

| Triệu chứng | Nguyên nhân thường gặp | Cách sửa |
|---|---|---|
| `GET /health` trả **503** (`database: "disconnected"`) | MongoDB Atlas chưa mở IP `0.0.0.0/0` cho Render, hoặc sai `MONGODB_URI` / chưa thay `<ATLAS_PASSWORD>`. | Vào Atlas → Network Access thêm `0.0.0.0/0`; kiểm tra lại `MONGODB_URI` trên Render (URL-encode ký tự đặc biệt trong password) rồi redeploy. |
| Log Render báo **`bad auth` / `Authentication failed`** | Sai username/password Database Access trên Atlas hoặc chưa URL-encode ký tự đặc biệt (`@`, `#`, `%`, `:`). | Kiểm tra user trong Atlas → Database Access, đặt lại mật khẩu chỉ gồm chữ/số hoặc URL-encode, cập nhật `MONGODB_URI` trên Render. |
| Trình duyệt báo **CORS blocked** hoặc API trả **403** (`Origin không hợp lệ`) | `CLIENT_ORIGIN` trên Render sai chính tả, dư dấu `/` cuối, hoặc khác URL Netlify thật; hoặc Postman gọi trực tiếp thiếu header `Origin`. | Đặt `CLIENT_ORIGIN=https://<TEN-SITE>.netlify.app` (không có `/` cuối) trên Render và redeploy; với Postman thêm header `Origin`. |
| Đăng nhập trả `200` nhưng **không lưu cookie** hoặc `GET /me` trả **401** | Frontend gọi thẳng URL Render thay vì `/api/v1` qua Netlify proxy, hoặc trình duyệt đang truy cập HTTP thay vì HTTPS. | Kiểm tra `frontend/js/config.js` dùng `PRODUCTION_API_BASE_URL = '/api/v1'` và `netlify.toml` có `status = 200`, `force = true`; truy cập bằng `https://`. |
| API trả **429 Too Many Requests** | Vượt ngưỡng `express-rate-limit` (15 lần/15 phút), hoặc `TRUST_PROXY_HOPS` đặt sai (`1` thay vì `2`) làm nhiều user dùng chung IP Netlify, hoặc vượt giới hạn gửi lại OTP (60s / 3 lần/giờ). | Kiểm tra `TRUST_PROXY_HOPS=2` trên Render; khi chạy Selenium hàng loạt có thể tạm đặt `RATE_LIMIT_DISABLED=true` trên staging rồi tắt lại sau khi test. |
| Đăng ký `201` hoặc `503` nhưng **không thấy mail trong Mailtrap** | Sai `MAILTRAP_SANDBOX_ID` hoặc `MAILTRAP_API_TOKEN`, quên đặt `EMAIL_PROVIDER=mailtrap_sandbox`, hoặc nhìn nhầm tab HTML thay vì Text. | Xem Render Logs (tìm dòng `Mailtrap Sandbox API rejected request with HTTP ...`); đối chiếu lại Sandbox ID và API Token trên Mailtrap; kiểm tra tab **Text** trong thư. |
| Lần gọi đầu bị **timeout** hoặc chờ rất lâu | Render gói Free vừa "ngủ" sau 15 phút không có truy cập (cold start 30–50 giây). | Gọi `GET https://<TEN-BACKEND>.onrender.com/health` trước để đánh thức server; tăng timeout cho request đầu tiên trong Selenium. |
| **404 Page Not Found** khi tải lại trang trên Netlify | Đường dẫn sai (thiếu `.html`) hoặc Publish directory trên Netlify đặt sai (không phải `frontend`). | Kiểm tra Site settings → Build & deploy → Publish directory = `frontend`; mở đúng URL `/register.html`, `/login.html`, `/dashboard.html`. |
| Netlify proxy trả **502 Bad Gateway** hoặc **504 Gateway Timeout** | Tên `<TEN-BACKEND>` trong `netlify.toml` sai, hoặc Backend Render đang cold start vượt ngưỡng timeout của Netlify proxy. | Kiểm tra URL trong `netlify.toml` khớp chính xác URL Render; mở `/health` trên Render để đánh thức trước rồi thử lại trên Netlify. |
