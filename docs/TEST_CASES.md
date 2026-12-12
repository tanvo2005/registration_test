# Tài liệu Kiểm thử — Registration Test System

## 1. Danh sách Test Case chức năng (TC01 – TC20 theo SRS mục 9.2)

| ID | Mô tả | Tiền điều kiện | Bước thực hiện | Dữ liệu test | Kết quả mong đợi |
|---|---|---|---|---|---|
| **TC01** | Đăng ký với dữ liệu hợp lệ | Email chưa tồn tại trong DB; SMTP hoạt động | 1. Mở `register.html`<br>2. Chọn vai trò `Freelancer`<br>3. Nhập họ tên, email, mật khẩu, nhập lại mật khẩu<br>4. Nhấn **Đăng ký** | `role`: `freelancer`<br>`fullName`: `Nguyen Van A`<br>`email`: `tc01@example.com`<br>`password`: `Password123`<br>`confirmPassword`: `Password123` | API trả `201`; tạo user `isVerified=false, status="pending"`; gửi email OTP 6 số thật; chuyển sang `verify-otp.html`. |
| **TC02** | Bỏ trống họ tên | Mở `register.html` | 1. Chọn vai trò<br>2. Để trống `fullName` (hoặc chỉ nhập khoảng trắng)<br>3. Nhập các trường khác hợp lệ và nhấn **Đăng ký** | `fullName`: `""` hoặc `"   "` | Frontend hiển thị lỗi dưới ô Họ và tên; nếu gọi API trực tiếp, Backend trả `400` với `errors[field="fullName"]`. |
| **TC03** | Nhập email sai định dạng | Mở `register.html` | 1. Nhập email không đúng định dạng<br>2. Nhấn **Đăng ký** | `email`: `user-at-gmail.com` | Frontend hiển thị lỗi định dạng email; Backend trả `400` với `errors[field="email"]`. |
| **TC04** | Email đã tồn tại (đã xác thực) | Tài khoản `verified@example.com` có `isVerified=true` | 1. Đăng ký lại với `verified@example.com`<br>2. Nhấn **Đăng ký** | `email`: `verified@example.com` | Backend trả `409 Conflict` (`"Email đã được sử dụng."`); không tạo bản ghi trùng trong `users`. |
| **TC05** | Mật khẩu và nhập lại mật khẩu không khớp | Mở `register.html` | 1. Nhập `password` khác `confirmPassword`<br>2. Nhấn **Đăng ký** | `password`: `Password123`<br>`confirmPassword`: `Password456` | Frontend báo lỗi dưới ô Nhập lại mật khẩu; Backend trả `400` (`errors[field="confirmPassword"]`). |
| **TC06** | Mật khẩu ngắn hơn 8 ký tự | Mở `register.html` | 1. Nhập mật khẩu 7 ký tự<br>2. Nhấn **Đăng ký** | `password`: `Pass123`<br>`confirmPassword`: `Pass123` | Frontend báo lỗi tối thiểu 8 ký tự; Backend trả `400` (`errors[field="password"]`). |
| **TC07** | Đăng ký với vai trò Freelancer | Email chưa tồn tại | 1. Chọn radio `Freelancer`<br>2. Hoàn tất đăng ký | `role`: `freelancer` | API trả `201`; bản ghi trong MongoDB `users` có `role: "freelancer"`. |
| **TC08** | Đăng ký với vai trò User | Email chưa tồn tại | 1. Chọn radio `User`<br>2. Hoàn tất đăng ký | `role`: `user` | API trả `201`; bản ghi trong MongoDB `users` có `role: "user"`. |
| **TC09** | Nhập OTP chính xác và còn hạn | Đã đăng ký và nhận email OTP trong vòng 5 phút | 1. Mở `verify-otp.html`<br>2. Nhập đúng 6 số OTP từ email<br>3. Nhấn **Xác nhận** | `email`: `tc01@example.com`<br>`otp`: `<mã 6 số thật>` | API trả `200`; `users.isVerified=true`, `status="active"`; `email_otps.isUsed=true`; chuyển sang `login.html`. |
| **TC10** | Nhập OTP sai | Đang có OTP active còn hạn | 1. Nhập mã OTP sai (ví dụ `000000`)<br>2. Nhấn **Xác nhận** | `otp`: `000000` | API trả `400`, báo số lần thử còn lại (`4`); trong `email_otps`, `attempts` tăng từ `0` lên `1`. |
| **TC11** | Nhập OTP hết hạn | Đã tạo OTP > 5 phút (hoặc chỉnh `expiresAt` về quá khứ trong MongoDB Compass) | 1. Nhập đúng mã OTP đã hết hạn<br>2. Nhấn **Xác nhận** | `otp`: `<mã cũ quá 5 phút>` | Backend tự kiểm tra `expiresAt`, trả `400` (`"Mã OTP đã hết hạn..."`) và đánh dấu `isUsed=true`. |
| **TC12** | Sử dụng lại OTP đã xác thực thành công | Đã hoàn tất TC09 | 1. Gọi lại `POST /verify-otp` với cùng email & mã OTP | `email`: `tc01@example.com`<br>`otp`: `<mã đã dùng>` | Backend trả `400` từ chối sử dụng lại. |
| **TC13** | Nhập OTP sai quá 5 lần | Đang có OTP active | 1. Nhập OTP sai liên tiếp 5 lần | `otp`: `000000` (x5) | Lần 1–4 trả `400`; lần 5 trả `429`, `email_otps.isUsed=true`; yêu cầu gửi lại mã mới. |
| **TC14** | Gửi lại OTP | Tài khoản đang `pending`, đã qua 60 giây kể từ lần gửi trước | 1. Nhấn **Gửi lại mã OTP**<br>2. Thử dùng mã OTP cũ<br>3. Dùng mã OTP mới | `email`: `pending@example.com` | API trả `200`; mã cũ có `isUsed=true` và bị từ chối khi verify; mã mới hợp lệ và xác thực thành công. |
| **TC15** | Đăng nhập khi email chưa xác thực | Tài khoản ở trạng thái `pending` (`isVerified=false`) | 1. Mở `login.html`<br>2. Nhập đúng email và mật khẩu<br>3. Nhấn **Đăng nhập** | `email`: `pending@example.com`<br>`password`: `Password123` | Backend trả `403` với `data.code="EMAIL_NOT_VERIFIED"`; Frontend thông báo và chuyển sang `verify-otp.html`. |
| **TC16** | Đăng nhập với email không tồn tại | Email không có trong DB | 1. Mở `login.html`<br>2. Nhập email chưa đăng ký & mật khẩu bất kỳ | `email`: `unknown@example.com`<br>`password`: `Password123` | Backend trả `401` với thông báo chung `"Email hoặc mật khẩu không chính xác."`. |
| **TC17** | Đăng nhập với mật khẩu sai | Tài khoản đã xác thực | 1. Nhập đúng email, sai mật khẩu<br>2. Nhấn **Đăng nhập** | `email`: `tc01@example.com`<br>`password`: `WrongPass999` | Backend trả `401` với đúng thông báo chung giống TC16 (chống dò email). |
| **TC18** | Đăng nhập với thông tin hợp lệ | Tài khoản đã xác thực (`isVerified=true, status="active"`) | 1. Mở `login.html`<br>2. Nhập đúng email & mật khẩu<br>3. Nhấn **Đăng nhập** | `email`: `tc01@example.com`<br>`password`: `Password123` | Backend trả `200`, gắn cookie `auth_token` (`HttpOnly`); chuyển sang `dashboard.html` hiển thị đúng họ tên, email, vai trò. |
| **TC19** | Truy cập trang bảo vệ khi chưa đăng nhập | Chưa đăng nhập / đã xóa cookie | 1. Mở `dashboard.html` hoặc gọi `GET /api/v1/auth/me` | Không có cookie `auth_token` | API trả `401`; trang `dashboard.html` tự chuyển hướng về `login.html`. |
| **TC20** | Đăng xuất và vô hiệu hóa phiên cũ | Đang đăng nhập tại `dashboard.html` | 1. Nhấn **Đăng xuất**<br>2. Thử quay lại `dashboard.html`<br>3. Dùng Postman gửi lại cookie `auth_token` cũ vào `GET /me` | Cookie `auth_token` cũ | `POST /logout` trả `200`, xóa cookie, tăng `tokenVersion` trong DB; gọi `GET /me` bằng cookie cũ bị từ chối `401`. |

---

## 2. Test Case Biên & Bảo mật bổ sung (SEC01 – SEC16)

| ID | Mô tả | Tiền điều kiện | Bước thực hiện | Dữ liệu test | Kết quả mong đợi |
|---|---|---|---|---|---|
| **SEC01** | Chuẩn hóa email viết hoa & có khoảng trắng | Email `norm@example.com` chưa tồn tại | 1. Đăng ký với `"  NORM@Example.COM  "`<br>2. Xác thực & đăng nhập với `"norm@example.com"` | `email`: `"  NORM@Example.COM  "` | Lưu trong DB là `"norm@example.com"`; xác thực và đăng nhập thành công; đăng ký lại `"norm@example.com"` sau khi verify bị `409`. |
| **SEC02** | Chuẩn hóa `fullName` có khoảng trắng thừa | Mở `register.html` / Postman | Gửi `POST /register` với nhiều khoảng trắng đầu/cuối/giữa | `fullName`: `"  Nguyen    Van   A  "` | Lưu trong DB là `"Nguyen Van A"`. |
| **SEC03** | Role không hợp lệ (`admin`) | Postman | Gửi `POST /register` với `role: "admin"` | `role`: `"admin"` | Backend trả `400` (`errors[field="role"]`); không tạo user. |
| **SEC04** | NoSQL Injection payload trong `email` / `password` | Postman | Gửi JSON chứa object MongoDB operator | `{"email":{"$ne":""},"password":{"$ne":""}}` | `express-validator` `.isString()` chặn ngay và trả `400`; không truy vấn bằng object operator. |
| **SEC05** | Mật khẩu biên đúng 8 ký tự | Email chưa tồn tại | Đăng ký với mật khẩu đúng 8 ký tự | `password`: `"Abcd1234"` | Chấp nhận hợp lệ (`201`). |
| **SEC06** | Mật khẩu vượt giới hạn 72 byte của bcrypt | Postman / Frontend | Đăng ký với mật khẩu 73 ký tự ASCII (hoặc chuỗi tiếng Việt > 72 byte UTF-8) | `password`: `"a".repeat(73)` | Frontend & Backend đều từ chối (`400`, vượt quá 72 byte). |
| **SEC07** | OTP chứa chữ cái hoặc ký tự đặc biệt | Đang ở `verify-otp.html` / Postman | Nhập `"12ab56"` trên UI và gửi `"12ab56"` qua Postman | `otp`: `"12ab56"` | UI tự lọc ký tự không phải số; Backend trả `400` (`errors[field="otp"]`). |
| **SEC08** | OTP rỗng hoặc thiếu chữ số | Postman | Gửi `POST /verify-otp` với `otp: ""` và `otp: "12345"` | `otp`: `""`, `"12345"` | Backend trả `400` (`errors[field="otp"]`). |
| **SEC09** | Gửi lại OTP trước 60 giây | Vừa đăng ký hoặc vừa resend < 60 giây | Gửi `POST /resend-otp` ngay lập tức | `email`: `pending@example.com` | Backend trả `429` kèm `data.retryAfterSeconds > 0`. |
| **SEC10** | Vượt quá 3 lần gửi lại OTP trong 1 giờ | Tài khoản `pending` đã gửi lại 3 lần (mỗi lần cách > 60s) | Thực hiện gửi lại lần thứ 4 trong cùng 1 giờ | `email`: `pending@example.com` | Backend trả `429` thông báo vượt giới hạn 3 lần/giờ. |
| **SEC11** | Đăng ký lại email đang `pending` | Tài khoản `pending@example.com` chưa verify, đã qua 60s | Gửi `POST /register` với họ tên/role/mật khẩu mới | `fullName`: `"Ten Moi"`, `role`: `"user"` | Không tạo bản ghi trùng; cập nhật `fullName`, `role`, `password` hash mới; vô hiệu hóa OTP cũ và gửi OTP mới (`201`). |
| **SEC12** | CSRF — Gửi request thay đổi trạng thái từ Origin lạ | Backend chạy với `CLIENT_ORIGIN=http://localhost:3000` | Dùng curl/Postman gửi `POST /login` hoặc `POST /logout` với header `Origin: https://evil.example.com` | Header `Origin: https://evil.example.com` | Middleware `csrfOriginProtection` trả `403 Forbidden`. |
| **SEC13** | Chống XSS trong `fullName` trên Dashboard | Đăng ký `fullName` chứa thẻ script | 1. Đăng ký `fullName`: `<img src=x onerror=alert(1)>`<br>2. Xác thực & đăng nhập vào `dashboard.html` | `fullName`: `<img src=x onerror=alert(1)>` | Dashboard hiển thị nguyên văn chuỗi text nhờ `textContent`, không thực thi JavaScript. |
| **SEC14** | Kiểm tra không rò rỉ dữ liệu nhạy cảm | Đã đăng ký & đăng nhập | Soi toàn bộ response của `/register`, `/verify-otp`, `/login`, `/me` | Các request hợp lệ | Không có `password`, `otpHash`, `token`, `tokenVersion`, hoặc stack trace trong JSON response; `localStorage` trống. |
| **SEC15** | Rate limiting theo IP | Postman | Gửi liên tiếp > 15 request `POST /login` trong 15 phút | 16 request liên tiếp | Request thứ 16 bị `express-rate-limit` chặn và trả `429`. |
| **SEC16** | Xử lý lỗi khi SMTP hoặc MongoDB không khả dụng | Tạm đặt sai `SMTP_PASS` hoặc ngắt mạng MongoDB | Gọi `POST /register` hoặc `GET /health` | Payload hợp lệ | Server không crash; trả `503 Service Unavailable`; nếu SMTP lỗi sau khi tạo OTP thì bản ghi OTP được rollback. |

---

## 3. Hướng dẫn kiểm tra dữ liệu bằng MongoDB Compass

1. Mở **MongoDB Compass**, dán `MONGODB_URI` và nhấn **Connect**.
2. Chọn database **`registration_test`**. Bạn sẽ thấy 2 collection:
   - **`users`**
   - **`email_otps`**

### Những gì cần kiểm tra trong `users`
- **Trước khi xác thực OTP**:
  - `email`: đã chuyển chữ thường và bỏ khoảng trắng (vd `"user@example.com"`).
  - `fullName`: đã chuẩn hóa khoảng trắng.
  - `password`: chuỗi bcrypt bắt đầu bằng `$2a$12$` hoặc `$2b$12$` (KHÔNG phải văn bản thuần).
  - `role`: chỉ có `"freelancer"` hoặc `"user"`.
  - `isVerified`: `false`, `status`: `"pending"`, `tokenVersion`: `0`.
- **Sau khi xác thực OTP (TC09)**:
  - `isVerified`: `true`, `status`: `"active"`.
- **Sau khi đăng xuất (TC20)**:
  - `tokenVersion` tăng lên `1` (mỗi lần logout tăng thêm `1`).
- **Tab Indexes của `users`**: có unique index `email_1`.

### Những gì cần kiểm tra trong `email_otps`
- **Sau khi đăng ký**:
  - `email`: email chuẩn hóa.
  - `otpHash`: chuỗi hex 64 ký tự (HMAC-SHA256), KHÔNG có mã 6 số dạng plaintext.
  - `expiresAt`: lớn hơn `createdAt` đúng **5 phút**.
  - `attempts`: `0` (tăng lên mỗi khi nhập sai; đạt `5` thì `isUsed` chuyển `true`).
  - `isUsed`: `false` (chuyển `true` sau khi xác thực thành công, bị hết hạn, sai quá 5 lần, hoặc bị thay thế bởi lần gửi lại mới).
- **Tab Indexes của `email_otps`**:
  - TTL index trên `expiresAt` (`expireAfterSeconds: 0`).
  - Partial unique index trên `email` với điều kiện `isUsed: false` (đảm bảo mỗi email tối đa 1 OTP active).

---

## 4. Gợi ý Locator ổn định cho Selenium IDE

Toàn bộ phần tử tương tác ở Frontend đều có `id` và `data-testid` ổn định:
- **Register (`register.html`)**: `[data-testid="input-role-freelancer"]`, `[data-testid="input-role-user"]`, `#fullName`, `#email`, `#password`, `#confirmPassword`, `#register-submit-btn`, `[data-testid="error-email"]`, `[data-testid="form-alert"]`.
- **Verify OTP (`verify-otp.html`)**: `[data-testid="otp-email-display"]`, `#otp`, `#verify-submit-btn`, `#resend-otp-btn`, `[data-testid="error-otp"]`.
- **Login (`login.html`)**: `#email`, `#password`, `#login-submit-btn`, `[data-testid="form-alert"]`.
- **Dashboard (`dashboard.html`)**: `[data-testid="user-fullname"]`, `[data-testid="user-email"]`, `[data-testid="user-role"]`, `#logout-btn`.
