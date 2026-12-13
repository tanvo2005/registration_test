# Registration Test System

Hệ thống web đăng ký tài khoản, xác thực Email OTP 6 chữ số, đăng nhập và đăng xuất với 2 vai trò **Freelancer** và **User**, xây dựng theo tài liệu đặc tả **SRS v1.0** để phục vụ thực hành kiểm thử phần mềm (Postman, Selenium IDE, MongoDB Compass, Chrome DevTools).

---

## 1. Công nghệ sử dụng

- **Frontend**: HTML5, CSS3, JavaScript thuần (không framework, không build tool).
- **Backend**: Node.js, Express.js, Mongoose, Nodemailer, bcryptjs, jsonwebtoken, dotenv, express-validator, cookie-parser, cors, helmet, express-rate-limit.
- **Database**: MongoDB Atlas (`registration_test` gồm 2 collection `users` và `email_otps`).
- **Deploy**: Frontend → **Netlify**, Backend → **Render**, Database → **MongoDB Atlas**.

---

## 2. Yêu cầu môi trường

- **Node.js** `>= 18.0.0` (hỗ trợ `node --watch`) và **npm**.
- Tài khoản **MongoDB Atlas** (hoặc MongoDB local khi phát triển).
- Tài khoản **SMTP** để gửi email OTP (Gmail App Password, Mailtrap hoặc Ethereal).
- Trình duyệt Chrome hoặc Edge phiên bản mới.

---

## 3. Cấu trúc thư mục

```text
registration-test-system/
├── frontend/
│   ├── index.html
│   ├── register.html
│   ├── verify-otp.html
│   ├── login.html
│   ├── dashboard.html
│   ├── freelancer-services.html
│   ├── client-requests.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── config.js
│       ├── register.js
│       ├── verify-otp.js
│       ├── login.js
│       ├── dashboard.js
│       └── role-page.js
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   └── EmailOTP.js
│   │   ├── controllers/
│   │   │   └── authController.js
│   │   ├── routes/
│   │   │   └── authRoutes.js
│   │   ├── services/
│   │   │   ├── emailService.js
│   │   │   └── otpService.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   ├── errorMiddleware.js
│   │   │   ├── securityMiddleware.js
│   │   │   └── validationMiddleware.js
│   │   └── app.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── docs/
│   ├── TEST_CASES.md
│   └── SELECTORS.md
├── tests/
│   └── postman/
│       ├── Registration_Test_System.postman_collection.json
│       └── Registration_Test_System.postman_environment.json
├── .gitignore
└── README.md
```

---

## 4. Cài đặt và chạy Local

### Bước 1: Cài đặt thư viện Backend
```bash
cd backend
npm install
```

### Bước 2: Tạo file `.env`
Sao chép từ `backend/.env.example` sang `backend/.env` và điền đầy đủ thông số:
```bash
cp .env.example .env
```

Sinh khóa bí mật ngẫu nhiên cho `JWT_SECRET` và `OTP_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Bảng biến môi trường (`backend/.env.example`)

| Biến | Bắt buộc | Mô tả | Ví dụ |
|---|---|---|---|
| `NODE_ENV` | Có | Môi trường chạy (`development` / `production`) | `development` |
| `PORT` | Không | Cổng lắng nghe của Express (mặc định `5000`) | `5000` |
| `MONGODB_URI` | Có | Chuỗi kết nối MongoDB Atlas (database `registration_test`) | `mongodb+srv://...` |
| `JWT_SECRET` | Có | Khóa bí mật ký JWT (tối thiểu 32 byte hex) | `<64-char-hex>` |
| `JWT_EXPIRES_IN` | Không | Thời hạn JWT (mặc định `1d`) | `1d` |
| `OTP_SECRET` | Có | Khóa bí mật HMAC-SHA256 để hash OTP | `<64-char-hex>` |
| `SMTP_HOST` | Có | Máy chủ SMTP | `smtp.gmail.com` |
| `SMTP_PORT` | Có | Cổng SMTP (`587` STARTTLS hoặc `465` SSL) | `587` |
| `SMTP_SECURE` | Không | `true` nếu dùng cổng `465`, `false` nếu dùng `587` | `false` |
| `SMTP_USER` | Có | Tài khoản đăng nhập SMTP | `your@gmail.com` |
| `SMTP_PASS` | Có | Mật khẩu ứng dụng SMTP (App Password) | `xxxx xxxx xxxx xxxx` |
| `MAIL_FROM` | Không | Địa chỉ người gửi hiển thị trên email | `"Registration Test System <your@gmail.com>"` |
| `CLIENT_ORIGIN` | Có | Origin Frontend được phép (CORS & CSRF), ngăn cách dấu phẩy nếu nhiều | `http://localhost:3000` |
| `OTP_DEBUG_LOG` | Không | Mặc định `false`. Không bao giờ log OTP plaintext; ở dev chỉ in URL preview Ethereal nếu dùng Ethereal | `false` |
| `APP_VERSION` | Không | Phiên bản đặc tả: `v1`, `v2`, `v3` (mặc định `v3`) | `v2` |
| `MAIL_MODE` | Không | `smtp` (mặc định, gửi thật) hoặc `mailbox` (hộp thư test trong RAM, **chỉ dùng khi kiểm thử**) | `mailbox` |
| `OTP_TTL_SECONDS` | Không | Thời hạn OTP tính bằng giây (mặc định `300`) | `10` |
| `OTP_RESEND_COOLDOWN_SECONDS` | Không | Thời gian chờ gửi lại OTP tính bằng giây (mặc định `60`) | `5` |
| `RATE_LIMIT_DISABLED` | Không | `true` để tắt `express-rate-limit` khi chạy Selenium (mặc định `false`) | `true` |

### Bước 3: Chạy Backend và Frontend
```bash
# Terminal 1 - Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 - Frontend (http://localhost:3000)
npx serve frontend -l 3000
```

Truy cập `http://localhost:3000/register.html` để bắt đầu sử dụng.

### Chạy từng phiên bản đặc tả (v1 / v2 / v3)

Một codebase duy nhất. Phiên bản được chọn bằng biến môi trường `APP_VERSION` lúc khởi động backend. Frontend gọi `GET /api/v1/config` để biết phiên bản và hiển thị `Phiên bản: vX` ở chân mọi trang (`data-testid="app-version"`).

| | v1 | v2 | v3 |
|---|---|---|---|
| OTP email | Không (kích hoạt ngay) | Có | Có |
| Sai OTP tối đa | — | 5 lần | 3 lần |
| Mật khẩu | ≥ 8 ký tự | ≥ 8 ký tự | ≥ 8 ký tự, có chữ hoa, chữ thường, chữ số |
| Trang theo vai trò | 404 | 404 | Có (403 nếu sai vai trò) |
| Ô đồng ý điều khoản | Có | Có | Có |

Bash / Git Bash:
```bash
cd backend
APP_VERSION=v1 MAIL_MODE=mailbox RATE_LIMIT_DISABLED=true npm run dev
APP_VERSION=v2 MAIL_MODE=mailbox RATE_LIMIT_DISABLED=true OTP_TTL_SECONDS=10 OTP_RESEND_COOLDOWN_SECONDS=5 npm run dev
APP_VERSION=v3 MAIL_MODE=mailbox RATE_LIMIT_DISABLED=true npm run dev
```

PowerShell:
```powershell
cd backend; $env:APP_VERSION='v2'; $env:MAIL_MODE='mailbox'; $env:RATE_LIMIT_DISABLED='true'; npm run dev
```

Biến môi trường đặt trên dòng lệnh sẽ ghi đè giá trị trong `.env`. Đổi phiên bản thì phải khởi động lại backend.

### Hộp thư test (`MAIL_MODE=mailbox`)

> ⚠️ **Chỉ dùng cho môi trường kiểm thử.** Ở chế độ này mã OTP được trả về qua HTTP cho bất kỳ ai gọi tới. Không bật trên server thật.

- Không gửi SMTP và không cần cấu hình `SMTP_*`. Thư được lưu trong RAM (tối đa 200 thư, mất khi restart).
- Xem trên trình duyệt: `http://localhost:5000/dev/mailbox` (thư mới nhất ở trên, mỗi thư có `data-testid="mail-item"` + `data-to`, mã nằm trong `data-testid="mail-otp"`).
- Lấy OTP mới nhất của một email: `GET http://localhost:5000/api/v1/dev/mailbox?to=user@example.com` trả về `{ success, data: { to, subject, otp, createdAt } }`.
- Xóa hộp thư: `DELETE http://localhost:5000/api/v1/dev/mailbox`.
- Khi `MAIL_MODE` khác `mailbox`, các route trên **không tồn tại** (404).

Danh sách `data-testid` cho Selenium xem tại [docs/SELECTORS.md](docs/SELECTORS.md).

---

## 5. Cấu hình MongoDB Atlas & SMTP

### MongoDB Atlas
1. Tạo Cluster miễn phí (M0) tại [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Vào **Database Access** → tạo Database User với quyền `readWrite` trên database `registration_test`.
3. Vào **Network Access** → **Add IP Address**:
   - Local: thêm IP hiện tại của máy.
   - Khi deploy lên Render (IP động): thêm `0.0.0.0/0` (Allow Access from Anywhere) kết hợp mật khẩu user mạnh.
4. Vào **Clusters → Connect → Drivers (Node.js)** để lấy `MONGODB_URI` và điền vào `.env`.

### SMTP (Gmail App Password)
1. Bật **2-Step Verification** cho tài khoản Google.
2. Vào [Google App Passwords](https://myaccount.google.com/apppasswords), tạo App Password mới (16 ký tự).
3. Cấu hình `.env`:
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=587`
   - `SMTP_SECURE=false`
   - `SMTP_USER=<email_gmail_của_bạn>`
   - `SMTP_PASS=<app_password_16_ký_tự>`
4. *(Tùy chọn test local không cần Gmail)*: Dùng [Mailtrap](https://mailtrap.io/) hoặc [Ethereal Email](https://ethereal.email/) và đặt thông tin SMTP tương ứng vào `.env`.

---

## 6. Tài liệu API

Tiền tố: `/api/v1/auth`. Định dạng response thống nhất: `{ success, message, data?, errors? }`.

| Method | Endpoint | Mô tả | Status Code |
|---|---|---|---|
| `GET` | `/health` | Kiểm tra trạng thái server và MongoDB | `200`, `503` |
| `POST` | `/api/v1/auth/register` | Đăng ký tài khoản & gửi OTP | `201`, `400`, `409`, `429`, `503` |
| `POST` | `/api/v1/auth/verify-otp` | Xác thực mã OTP 6 chữ số | `200`, `400`, `429`, `503` |
| `POST` | `/api/v1/auth/resend-otp` | Gửi lại mã OTP (cooldown 60s, tối đa 3 lần/giờ) | `200`, `400`, `429`, `503` |
| `POST` | `/api/v1/auth/login` | Đăng nhập & cấp cookie `HttpOnly` JWT | `200`, `400`, `401`, `403`, `429`, `503` |
| `POST` | `/api/v1/auth/logout` | Đăng xuất (tăng `tokenVersion` & xóa cookie) | `200`, `401`, `403`, `503` |
| `GET` | `/api/v1/auth/me` | Lấy thông tin người dùng hiện tại | `200`, `401`, `503` |
| `GET` | `/api/v1/config` | Phiên bản đang chạy `{ version, otpResendCooldownSeconds, otpMaxAttempts }` | `200` |
| `GET` | `/api/v1/freelancer/services` | (v3) Dịch vụ mẫu, chỉ role `freelancer` | `200`, `401`, `403`, `404` (v1/v2) |
| `GET` | `/api/v1/client/requests` | (v3) Yêu cầu mẫu, chỉ role `user` | `200`, `401`, `403`, `404` (v1/v2) |
| `GET`/`DELETE` | `/api/v1/dev/mailbox` | Hộp thư test (chỉ khi `MAIL_MODE=mailbox`) | `200`, `400`, `404` |

Ở v1, `verify-otp` và `resend-otp` không tồn tại (404), còn `register` trả `201` với `"Đăng ký thành công."` và tài khoản được kích hoạt ngay.

### Ví dụ Request / Response

**`POST /api/v1/auth/register`**
```json
// Request
{
  "fullName": "Nguyen Van A",
  "email": "user@example.com",
  "password": "Password123",
  "confirmPassword": "Password123",
  "role": "freelancer",
  "acceptTerms": true
}

// Response 201
{
  "success": true,
  "message": "Mã OTP đã được gửi đến email của bạn.",
  "data": {
    "email": "user@example.com",
    "role": "freelancer",
    "status": "pending"
  }
}
```

**Lỗi Validate (`400 Bad Request`)**
```json
{
  "success": false,
  "message": "Dữ liệu đầu vào không hợp lệ.",
  "errors": [
    { "field": "password", "message": "Mật khẩu phải có ít nhất 8 ký tự." }
  ]
}
```

**`POST /api/v1/auth/login` (tài khoản chưa xác thực — `403`)**
```json
{
  "success": false,
  "message": "Tài khoản chưa xác thực email. Vui lòng xác thực OTP trước khi đăng nhập.",
  "data": {
    "code": "EMAIL_NOT_VERIFIED",
    "email": "user@example.com"
  }
}
```

---

## 7. Hướng dẫn kiểm thử

- **Postman**: Import `tests/postman/Registration_Test_System.postman_collection.json` và `tests/postman/Registration_Test_System.postman_environment.json`, chạy lần lượt từ folder `00` đến `03` (cập nhật biến `otpCode` từ email thật ở bước TC09).
- **Bảng Test Case & MongoDB Compass**: Xem chi tiết toàn bộ TC01–TC20, 16 case biên/bảo mật (`SEC01–SEC16`), và hướng dẫn kiểm tra MongoDB Compass + Selenium IDE tại [docs/TEST_CASES.md](docs/TEST_CASES.md).

---

## 8. Hướng dẫn Deploy (Render + Netlify)

### Bước 1: Deploy Backend lên Render
1. Đẩy mã nguồn lên GitHub (đảm bảo **không** commit `.env`).
2. Tạo **Web Service** mới trên [Render](https://render.com/) trỏ tới repo GitHub:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
3. Thêm đầy đủ Environment Variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, `OTP_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `OTP_DEBUG_LOG=false`, và `CLIENT_ORIGIN=https://<your-site>.netlify.app`.
4. Sau khi deploy xong, ghi lại URL Backend (vd `https://registration-test-api.onrender.com`).

### Bước 2: Deploy Frontend lên Netlify
1. Cập nhật `PRODUCTION_API_BASE_URL` trong `frontend/js/config.js` thành `https://<your-render-backend>.onrender.com/api/v1`.
2. Tạo site mới trên [Netlify](https://www.netlify.com/):
   - **Publish directory**: `frontend`
   - **Build command**: *(để trống)*
3. Sau khi có URL Netlify (`https://<your-site>.netlify.app`), quay lại Render cập nhật chính xác biến `CLIENT_ORIGIN` (không có dấu `/` ở cuối) và redeploy nếu cần.

### Lưu ý cấu hình Cookie Cross-site & CORS
- Khi `NODE_ENV=production`, Backend tự cấu hình cookie `auth_token` với `HttpOnly: true`, `Secure: true`, `SameSite: 'none'` và bật `app.set('trust proxy', 1)` để hoạt động qua reverse proxy HTTPS của Render.
- Frontend luôn gửi `credentials: 'include'` trong mọi `fetch`.
- CORS chỉ chấp nhận đúng origin trong `CLIENT_ORIGIN` với `credentials: true`.

---

## 9. Các quyết định thiết kế chính

1. **CSRF Protection (Origin/Referer Verification)**: Chọn kiểm tra `Origin`/`Referer` chặt chẽ cho các request thay đổi trạng thái (thay vì double-submit cookie) vì Frontend (Netlify) và Backend (Render) chạy khác domain gốc nên `document.cookie` trên Netlify không thể đọc cookie do domain Render thiết lập. Kết hợp thêm header `X-Requested-With` và CORS strict.
2. **Vô hiệu hóa phiên đăng xuất phía Server**: Lưu `tokenVersion` trong `User`, đính kèm vào JWT payload; khi gọi `/logout`, Backend tăng `tokenVersion` và xóa cookie `auth_token`. Mọi JWT cũ bị `authMiddleware` từ chối `401`.
3. **Chống dò email (Anti-enumeration)**:
   - `POST /login`: trả cùng thông báo `"Email hoặc mật khẩu không chính xác."` cho cả email không tồn tại lẫn sai mật khẩu (kèm dummy bcrypt compare để cân bằng thời gian). Riêng trường hợp đúng mật khẩu nhưng chưa xác thực email trả `403` + `code: "EMAIL_NOT_VERIFIED"` để Frontend điều hướng sang trang OTP.
   - `POST /resend-otp`: trả thông báo trung tính `200` (`"Nếu email đang chờ xác thực, mã OTP mới đã được gửi."`) khi email không tồn tại hoặc đã xác thực để tránh lộ danh sách email đã đăng ký.
4. **Tính nhất quán khi gửi email lỗi**: Nếu SMTP thất bại sau khi tạo bản ghi `EmailOTP`, Backend thực hiện rollback (xóa bản ghi OTP vừa tạo) và không tiêu tốn lượt gửi/cooldown, đồng thời trả `503` để người dùng có thể thử lại ngay.
5. **Giới hạn resend bền vững qua TTL**: Ngoài trường `resendCount` trên `email_otps` (có TTL index xóa sau khi hết hạn 5 phút), Backend theo dõi thêm `otpResendCount`, `otpResendWindowStart`, `lastOtpSentAt` trên `User` để đảm bảo giới hạn 3 lần/giờ không bị reset khi TTL dọn document OTP cũ.

---

## 10. Hạn chế đã biết

- **Third-Party Cookie trên một số trình duyệt**: Khi Netlify và Render dùng 2 domain hoàn toàn khác nhau (`netlify.app` và `onrender.com`), Safari ITP hoặc Chrome ở chế độ ẩn danh chặn cookie bên thứ ba có thể không gửi `auth_token`. *Khắc phục cho môi trường production thực tế*: gắn custom domain cùng root domain (ví dụ `app.example.com` cho Netlify và `api.example.com` cho Render).
- **Render Free Tier Cold Start**: Server có thể tạm ngủ sau 15 phút không có request, khiến request đầu tiên chậm ~30–50 giây.
- **Rate Limiter lưu trên bộ nhớ RAM (in-memory)**: Khi restart server hoặc scale nhiều instance, bộ đếm `express-rate-limit` sẽ reset; cần dùng Redis store nếu mở rộng nhiều node.
