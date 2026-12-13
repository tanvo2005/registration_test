# Cẩm nang & Checklist Deploy Staging — Registration Test System

> **Lưu ý**: Giao diện dashboard, tên nút và giới hạn gói miễn phí của Render, Netlify, MongoDB Atlas, Mailtrap có thể thay đổi theo thời gian. Vui lòng đối chiếu tài liệu chính thức của từng dịch vụ khi thao tác. Tuyệt đối **không** commit file `.env` hay dán secret/mật khẩu vào Git hoặc chat.

---

## 1. Các quyết định đã chốt

| Hạng mục | Quyết định đã áp dụng |
|---|---|
| **Database** | Dùng lại database **`registration_test`** trên MongoDB Atlas (đảm bảo Network Access đã mở `0.0.0.0/0` ở trạng thái `Active`). |
| **Email OTP (Staging)** | Dùng **Mailtrap Email Sandbox HTTPS API** (`EMAIL_PROVIDER=mailtrap_sandbox`) vì Render Free chặn SMTP cổng 25/465/587. |
| **Email OTP (Local)** | Giữ lại `nodemailer` + Gmail App Password cũ chỉ trong `backend/.env` local (không đưa lên Render/Git). |
| **Phiên bản mặc định** | `APP_VERSION=v1` trong `render.yaml` (không OTP — đăng ký xong đăng nhập ngay); vẫn giữ nguyên code `v2`/`v3` để bật lại qua biến môi trường trên Render khi cần. |
| **Kiến trúc Proxy & Cookie** | **Netlify** proxy `/api/*` → Render (`netlify.toml`), Frontend gọi đường dẫn tương đối `/api/v1`, cookie `auth_token` cấu hình `HttpOnly; Secure; SameSite=Lax` (same-origin, không bị chặn third-party cookie). |
| **Rate Limit sau 2 Proxy** | Đặt `TRUST_PROXY_HOPS=2` trên Render (Netlify proxy → Render proxy → Express) để đếm đúng IP người dùng. |
| **Thứ tự Deploy** | Deploy **Render TRƯỚC Netlify** để lấy tên/URL backend thật điền vào `netlify.toml`. |
| **Bảo mật & Kiểm thử** | Khóa cứng `/dev/mailbox` khi `NODE_ENV=production`; gỡ `window.alert()`, dùng banner `[data-testid="form-alert"]` cho Selenium; giữ nguyên `stash@{0}`. |

---

## 2. Kiến trúc hệ thống sau khi Deploy

```text
Trình duyệt / Selenium
   │  HTTPS (same-origin, cookie auth_token: HttpOnly; Secure; SameSite=Lax)
   ▼
Netlify (Publish directory: frontend, không build command)
   │  netlify.toml proxy: /api/* -> https://<TEN-BACKEND>.onrender.com/api/:splat (status 200, force = true)
   ▼
Render Web Service (Root Directory: backend, Node.js, plan Free, TRUST_PROXY_HOPS=2)
   ├──► MongoDB Atlas (database: registration_test)
   └──► Mailtrap Email Sandbox HTTPS API (https://sandbox.api.mailtrap.io/api/send/<MAILTRAP_SANDBOX_ID>)
```

---

## 3. Biến môi trường đặt ở đâu? (Render vs Netlify)

Frontend gọi `/api/v1` qua proxy nên **không cần đặt biến môi trường bí mật trên Netlify** (chỉ thay `<TEN-BACKEND>` trong `netlify.toml`). Toàn bộ biến môi trường nằm trên **Render Dashboard**:

| Biến môi trường | Nơi đặt | Bắt buộc | Giá trị / Ghi chú |
|---|---|---|---|
| `NODE_ENV` | Render (`render.yaml`) | Có | `production` |
| `EMAIL_PROVIDER` | Render (`render.yaml`) | Có | `mailtrap_sandbox` |
| `JWT_EXPIRES_IN` | Render (`render.yaml`) | Có | `1d` |
| `APP_VERSION` | Render (`render.yaml`) | Có | `v1` (không OTP; đổi sang `v2`/`v3` khi cần test OTP hoặc phân quyền) |
| `TRUST_PROXY_HOPS` | Render (`render.yaml`) | Có | `2` |
| `OTP_TTL_SECONDS` | Render (`render.yaml`) | Không | `300` (5 phút) |
| `OTP_RESEND_COOLDOWN_SECONDS` | Render (`render.yaml`) | Không | `60` |
| `RATE_LIMIT_DISABLED` | Render (`render.yaml`) | Không | `false` (chỉ tạm đặt `true` khi chạy Selenium hàng loạt) |
| `MAIL_FROM_ADDRESS` | Render (`render.yaml`) | Có | `no-reply@registration-test.local` |
| `MONGODB_URI` | **Render Dashboard (Secret)** | Có | `mongodb+srv://<ATLAS_USER>:<ATLAS_PASSWORD>@<CLUSTER_HOST>/registration_test?retryWrites=true&w=majority` |
| `JWT_SECRET` | **Render Dashboard (Secret)** | Có | Chuỗi hex 64 ký tự ngẫu nhiên mới |
| `OTP_SECRET` | **Render Dashboard (Secret)** | Có | Chuỗi hex 64 ký tự ngẫu nhiên mới (khác `JWT_SECRET`) |
| `MAILTRAP_API_TOKEN` | **Render Dashboard (Secret)** | Có | API Token từ Mailtrap Email Testing |
| `MAILTRAP_SANDBOX_ID` | **Render Dashboard (Secret)** | Có | ID Inbox (chữ số) từ Mailtrap Email Testing |
| `CLIENT_ORIGIN` | **Render Dashboard** | Có | `https://<TEN-SITE>.netlify.app` (**không có `/` cuối**) |

---

## 4. Checklist từng bước Deploy (Render TRƯỚC Netlify)

### Bước 1: Sinh `JWT_SECRET` và `OTP_SECRET` mới cho Staging
- [ ] Chạy lệnh sau **2 lần** trên PowerShell máy cá nhân để lấy 2 chuỗi hex 64 ký tự **khác nhau**, lưu tạm vào ghi chú cá nhân:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- [ ] *(Tùy chọn)* Giữ nguyên Gmail App Password cũ chỉ cho chạy local (`backend/.env`), **không** nhập lên Render.

### Bước 2: Đẩy code đã chuẩn hóa lên GitHub *(Đã hoàn thành)*
- [x] Đã kiểm tra `git check-ignore -v backend/.env` và đảm bảo `.env` không bị commit.
- [x] Đã push `render.yaml`, `netlify.toml`, `emailService` (Mailtrap API), `config.js` (`/api/v1`), `SameSite=Lax`, `TRUST_PROXY_HOPS` lên nhánh `main`.

### Bước 3: Kiểm tra MongoDB Atlas (`registration_test`)
- [ ] Đăng nhập [MongoDB Atlas](https://cloud.mongodb.com/) → **SECURITY → Network Access**.
- [ ] Xác nhận đã có dòng **`0.0.0.0/0`** ở trạng thái **`Active`** (nếu chưa có: bấm **+ ADD IP ADDRESS** → **ALLOW ACCESS FROM ANYWHERE** → **Confirm**).
- [ ] Chuẩn bị sẵn `MONGODB_URI` trỏ tới database `/registration_test` (nếu mật khẩu có ký tự đặc biệt `@`, `#`, `:`, `/`, `%` thì phải URL-encode).

### Bước 4: Tạo Mailtrap Email Sandbox & lấy Token
- [ ] Đăng nhập [Mailtrap](https://mailtrap.io/) → menu trái chọn **Email Testing (Sandboxes) → Inboxes → My Inbox** *(không chọn nhầm mục Email Sending)*.
- [ ] Lấy **`MAILTRAP_SANDBOX_ID`** từ URL trình duyệt: `https://mailtrap.io/inboxes/<SANDBOX_ID>/messages`.
- [ ] Vào **Settings → API Tokens** → tạo hoặc lấy **`MAILTRAP_API_TOKEN`** có quyền trên Inbox đó.

### Bước 5: Deploy Backend lên Render *(làm TRƯỚC Netlify)*
- [ ] Đăng nhập [Render](https://dashboard.render.com/) bằng tài khoản GitHub.
- [ ] Chọn **New + → Blueprint** (đọc tự động từ `render.yaml`) **hoặc** **New + → Web Service** kết nối repo `tanvo2005/registration_test`:
  - **Root Directory**: `backend`
  - **Runtime**: `Node`
  - **Build Command**: `npm install`
  - **Start Command**: `node server.js`
  - **Instance Type**: `Free`
  - **Health Check Path**: `/health`
- [ ] Nhập 6 biến `sync: false` trên Render Dashboard:
  - `MONGODB_URI` = `<CHUOI_KET_NOI_ATLAS_REGISTRATION_TEST>`
  - `JWT_SECRET` = `<64_KY_TU_HEX_LAN_1>`
  - `OTP_SECRET` = `<64_KY_TU_HEX_LAN_2>`
  - `MAILTRAP_API_TOKEN` = `<TOKEN_MAILTRAP>`
  - `MAILTRAP_SANDBOX_ID` = `<ID_INBOX_MAILTRAP>`
  - `CLIENT_ORIGIN` = `http://localhost:3000` *(điền tạm, sẽ cập nhật thành URL Netlify ở Bước 7)*
- [ ] Bấm **Deploy** và chờ trạng thái chuyển sang **`Live`**.
- [ ] Mở trình duyệt truy cập `https://<TEN-BACKEND>.onrender.com/health`:
  - **Kết quả cần thấy**: HTTP `200`, JSON có `"success": true`, `"database": "connected"`.
- [ ] Ghi lại chính xác tên/URL backend Render: `https://<TEN-BACKEND>.onrender.com`.

### Bước 6: Cập nhật `netlify.toml` & Deploy Frontend lên Netlify
- [ ] Mở file `netlify.toml` ở thư mục gốc dự án, thay `<TEN-BACKEND>` bằng tên service Render thật ở Bước 5:
  ```toml
  to = "https://<TEN-BACKEND-THAT>.onrender.com/api/:splat"
  ```
- [ ] Commit và push `netlify.toml` lên GitHub:
  ```powershell
  git add netlify.toml
  git commit -m "chore: configure Render backend URL in netlify.toml"
  git push origin main
  ```
- [ ] Đăng nhập [Netlify](https://app.netlify.com/) → **Add new site → Import an existing project → GitHub** → chọn repo `tanvo2005/registration_test`:
  - **Branch to deploy**: `main`
  - **Build command**: *(để trống)*
  - **Publish directory**: `frontend`
- [ ] Bấm **Deploy site** → chờ deploy xong và ghi lại URL chính thức: `https://<TEN-SITE>.netlify.app`.

### Bước 7: Cập nhật `CLIENT_ORIGIN` trên Render & Redeploy
- [ ] Quay lại **Render Dashboard** → chọn Web Service của bạn → tab **Environment**.
- [ ] Sửa `CLIENT_ORIGIN` thành đúng URL Netlify: `https://<TEN-SITE>.netlify.app` (**không có dấu `/` ở cuối**).
- [ ] Bấm **Save Changes** (Render sẽ tự redeploy; nếu không, bấm **Manual Deploy → Deploy latest commit**).
- [ ] Chờ Render chuyển **`Live`** và kiểm tra lại `https://<TEN-BACKEND>.onrender.com/health` trả `200`.

---

## 5. Checklist kiểm thử sau Deploy

### Kiểm thử thủ công End-to-End
1. **Đánh thức Render trước (P13)**: Mở `https://<TEN-BACKEND>.onrender.com/health` thấy `200` (`connected`) trước khi mở Netlify *(tránh Render Free cold start 30–50s làm vượt timeout proxy Netlify gây `502`/`504`)*.
2. **Trang chủ**: Mở `https://<TEN-SITE>.netlify.app/index.html` → chân trang hiện `Phiên bản: v2`.
3. **Đăng ký**: Vào `register.html` → chọn vai trò, điền họ tên, email bất kỳ (vd `test1@example.com`), mật khẩu ≥ 8 ký tự, tick điều khoản → nhấn **Đăng ký** → banner `[data-testid="form-alert"]` báo đã gửi OTP và tự chuyển sang `verify-otp.html`.
4. **Nhận OTP trên Mailtrap**: Mở Mailtrap Sandbox Inbox → thấy thư tiêu đề *"Mã xác thực email OTP - Registration Test System"* có cả bản **HTML** và **Text** chứa mã 6 số.
5. **Xác thực OTP**: Nhập mã 6 số vào `verify-otp.html` → bấm **Xác nhận** → thông báo thành công và chuyển sang `login.html`.
6. **Đăng nhập & Giữ phiên**: Đăng nhập → vào `dashboard.html` hiển thị đúng họ tên, email, vai trò → nhấn **F5 tải lại trang** vẫn giữ đăng nhập (DevTools → Application → Cookies thấy `auth_token` có `HttpOnly`, `Secure`, `SameSite=Lax`, thuộc domain Netlify).
7. **Đăng xuất**: Bấm **Đăng xuất** → chuyển về `login.html`; truy cập lại `dashboard.html` tự bị đẩy về `login.html`.
8. **Xác minh Rate Limit qua 2 hop proxy (P12)**: Trên DevTools → Network, gửi sai `/api/v1/auth/login` 2 lần từ Wi-Fi thấy `RateLimit-Remaining` giảm (`14 → 13`); thử 1 lần từ 4G điện thoại thấy `RateLimit-Remaining` là `14` (độc lập).

### Lưu ý khi chạy Selenium & Postman với bản Staging
- **Biến môi trường test**: Đặt `FRONT_URL=https://<TEN-SITE>.netlify.app`.
- **Cold start (P13)**: Trong bước khởi tạo (`beforeAll`), gọi `GET https://<TEN-BACKEND>.onrender.com/health` với timeout 60–90 giây trước khi bắt đầu chạy test.
- **Dọn Mailtrap & lấy OTP tự động**:
  - Dọn hộp thư trước mỗi lần chạy: `PATCH https://mailtrap.io/api/accounts/<ACCOUNT_ID>/inboxes/<SANDBOX_ID>/clean` (header `Api-Token: <MAILTRAP_API_TOKEN>`).
  - Lấy danh sách thư: `GET https://mailtrap.io/api/accounts/<ACCOUNT_ID>/inboxes/<SANDBOX_ID>/messages`.
  - Lấy nội dung text: `GET .../messages/<MESSAGE_ID>/body.txt` → tách 6 chữ số bằng regex `\b\d{6}\b`.
- **Email duy nhất**: Dùng email khác nhau cho mỗi test case (vd `user+<timestamp>@example.com`).
- **Postman / gọi API trực tiếp**: Với các request `POST`/`PUT`/`PATCH`/`DELETE`, **bắt buộc gửi header `Origin: https://<TEN-SITE>.netlify.app`** khớp `CLIENT_ORIGIN` để không bị middleware CSRF chặn `403`.

---

## 6. Bảng xử lý lỗi thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách sửa |
|---|---|---|
| `GET /health` trả **503** (`database: "disconnected"`) | MongoDB Atlas chưa mở IP `0.0.0.0/0` cho Render, hoặc sai `MONGODB_URI`. | Vào Atlas → Network Access thêm `0.0.0.0/0`; kiểm tra lại `MONGODB_URI` trên Render rồi redeploy. |
| Render Logs báo **`bad auth` / `Authentication failed`** | Sai username/password Atlas hoặc mật khẩu có ký tự đặc biệt chưa URL-encode. | Kiểm tra Database Access trên Atlas, URL-encode mật khẩu (hoặc đổi sang chỉ chữ & số), cập nhật `MONGODB_URI` trên Render. |
| **CORS blocked** hoặc API trả **403** (`Origin không hợp lệ`) | `CLIENT_ORIGIN` trên Render sai, dư dấu `/` cuối, hoặc Postman thiếu header `Origin`. | Đặt `CLIENT_ORIGIN=https://<TEN-SITE>.netlify.app` (không có `/` cuối) trên Render và redeploy; thêm header `Origin` trong Postman. |
| Login trả `200` nhưng **không lưu cookie** hoặc `/me` trả **401** | Frontend gọi thẳng domain Render thay vì `/api/v1` qua Netlify proxy, hoặc truy cập HTTP thay vì HTTPS. | Xác nhận `frontend/js/config.js` dùng `'/api/v1'` và `netlify.toml` có `status = 200`, `force = true`; truy cập bằng `https://`. |
| API trả **429 Too Many Requests** | Vượt ngưỡng `express-rate-limit` (15 lần/15 phút), sai `TRUST_PROXY_HOPS`, hoặc vượt giới hạn gửi lại OTP (60s / 3 lần/giờ). | Kiểm tra `TRUST_PROXY_HOPS=2` trên Render; nếu chạy Selenium hàng loạt có thể tạm đặt `RATE_LIMIT_DISABLED=true` rồi tắt lại. |
| Không thấy mail OTP trong Mailtrap | Sai `MAILTRAP_SANDBOX_ID` / `MAILTRAP_API_TOKEN`, quên `EMAIL_PROVIDER=mailtrap_sandbox`, hoặc xem nhầm inbox. | Xem Render Logs (tìm `Mailtrap Sandbox API rejected request with HTTP ...`); đối chiếu lại Sandbox ID và API Token trên Mailtrap. |
| Request đầu bị **timeout** | Render Free vừa "ngủ" sau 15 phút không có truy cập (cold start 30–50 giây). | Gọi `GET https://<TEN-BACKEND>.onrender.com/health` trước để đánh thức server; tăng timeout request đầu trong Selenium. |
| **404 Page Not Found** khi tải lại trang trên Netlify | Publish directory không phải `frontend` hoặc thiếu đuôi `.html`. | Kiểm tra Netlify → Site settings → Publish directory = `frontend`; mở đúng `/register.html`, `/login.html`, `/dashboard.html`. |
| Netlify proxy trả **502** hoặc **504** | Sai `<TEN-BACKEND>` trong `netlify.toml`, hoặc Render đang cold start vượt ngưỡng timeout của Netlify proxy *(đối chiếu giới hạn timeout chính thức của Netlify)*. | Sửa đúng URL Render trong `netlify.toml` rồi push; đánh thức `/health` trên Render trước khi truy cập Netlify. |
