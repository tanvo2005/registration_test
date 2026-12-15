# Danh sách `data-testid` cho Selenium

Cách dùng locator: `css=[data-testid="input-email"]` (Selenium IDE) hoặc `By.cssSelector("[data-testid='input-email']")` (WebDriver).

Mọi trang đều có `app-version` ở chân trang, nội dung `Phiên bản: v1|v2|v3`. Nội dung này được điền sau khi gọi `GET /api/v1/config`, nên hãy chờ cho tới khi text không còn là `Phiên bản: …`.

## `index.html` (trang chủ)
| data-testid | Phần tử |
|---|---|
| `nav-toggle` | Nút mở menu (mobile) |
| `header-auth` | Khu vực đăng nhập/đăng xuất trên header |
| `btn-login`, `btn-register` | Nút Đăng nhập / Đăng ký (khi chưa đăng nhập) |
| `header-user-name` | Tên người dùng (khi đã đăng nhập) |
| `btn-dashboard`, `btn-logout` | Nút vào Dashboard / Đăng xuất |
| `btn-cta-user`, `btn-cta-freelancer`, `btn-cta-bottom` | Các nút kêu gọi đăng ký |
| `app-version` | Phiên bản |

## `register.html`
| data-testid | Phần tử |
|---|---|
| `register-form` | Form đăng ký |
| `form-alert` | Thông báo chung (thành công: "Đăng ký thành công." ở v1, "Mã OTP đã được gửi đến email của bạn." ở v2/v3; lỗi: "Email đã được sử dụng.", ...) |
| `role-option-freelancer`, `role-option-user` | Nhãn (label) vai trò, dùng để click |
| `input-role-freelancer`, `input-role-user` | Radio vai trò |
| `error-role` | Lỗi vai trò |
| `input-fullName`, `error-fullName` | Họ và tên + lỗi |
| `input-email`, `error-email` | Email + lỗi |
| `input-password`, `toggle-password-btn`, `password-hint`, `error-password` | Mật khẩu, nút hiện/ẩn, gợi ý, lỗi |
| `input-confirmPassword`, `toggle-confirmPassword-btn`, `error-confirmPassword` | Nhập lại mật khẩu |
| `label-acceptTerms`, `input-acceptTerms`, `error-acceptTerms` | Ô "Tôi đồng ý với điều khoản sử dụng" |
| `register-submit-btn` | Nút "Đăng ký" (luôn bấm được; nếu chưa tick điều khoản sẽ hiện lỗi ở `error-acceptTerms`) |
| `link-to-login` | Link sang đăng nhập |
| `app-version` | Phiên bản |

Sau khi đăng ký thành công, trang chờ khoảng 1,2 giây rồi mới chuyển: sang `login.html` ở v1, sang `verify-otp.html` ở v2/v3.

## `verify-otp.html` (chỉ v2/v3)
| data-testid | Phần tử |
|---|---|
| `otp-email-display` | Email đang xác thực |
| `form-alert` | Thông báo (thành công / lỗi OTP / lỗi gửi lại) |
| `not-found` | "Không tìm thấy trang." (chỉ hiện ở v1, form bị ẩn) |
| `verify-otp-form` | Form OTP |
| `input-verify-email`, `error-email` | Ô email dự phòng (khi URL không có `?email=`) |
| `input-otp`, `otp-hint`, `error-otp` | Ô OTP, gợi ý số lần sai tối đa, lỗi định dạng |
| `verify-submit-btn` | Nút "Xác nhận" |
| `resend-otp-btn` | Nút "Gửi lại mã" (luôn bấm được; bấm sớm sẽ hiện "Vui lòng chờ N giây trước khi yêu cầu mã OTP mới.") |
| `resend-countdown` | Chữ trên nút: `Gửi lại mã (Ns)` khi đang đếm ngược, `Gửi lại mã` khi hết |
| `link-to-login`, `link-to-register` | Link điều hướng |
| `app-version` | Phiên bản |

## `login.html`
| data-testid | Phần tử |
|---|---|
| `login-form` | Form đăng nhập |
| `form-alert` | Thông báo (vd. "Đăng ký thành công.", "Xác thực email thành công.", "Tài khoản chưa xác thực email. ...") |
| `input-email`, `error-email` | Email |
| `input-password`, `toggle-password-btn`, `error-password` | Mật khẩu |
| `login-submit-btn` | Nút "Đăng nhập" |
| `link-to-register` | Link đăng ký |
| `app-version` | Phiên bản |

## `dashboard.html`
| data-testid | Phần tử |
|---|---|
| `dashboard-loading`, `dashboard-content` | Trạng thái tải / nội dung |
| `dashboard-alert` | Thông báo |
| `user-fullname`, `user-email`, `user-role`, `user-status` | Thông tin tài khoản (`user-role` là `Freelancer` hoặc `User`) |
| `logout-btn` | Nút đăng xuất |
| `role-actions` | Khu vực nút theo vai trò |
| `btn-freelancer-services` | Nút "Dịch vụ của tôi". **Chỉ có ở v3, chỉ với Freelancer** (không tồn tại trong DOM ở trường hợp khác) |
| `btn-client-requests` | Nút "Yêu cầu của tôi". **Chỉ có ở v3, chỉ với User** |
| `app-version` | Phiên bản |

## `freelancer-services.html` ("Dịch vụ của tôi") và `client-requests.html` ("Yêu cầu của tôi")
| data-testid | Phần tử |
|---|---|
| `page-loading` | Đang tải |
| `page-content` | Nội dung trang (chỉ hiện khi API trả 200) |
| `page-title` | Tiêu đề "Dịch vụ của tôi" / "Yêu cầu của tôi" |
| `page-items`, `page-item` | Danh sách và từng mục |
| `access-denied` | "Bạn không có quyền truy cập trang này." (403, sai vai trò) |
| `not-found` | "Không tìm thấy trang." (404, ở v1/v2) |
| `page-error` | Lỗi khác / mất kết nối |
| `link-to-dashboard` | Quay lại Dashboard |
| `app-version` | Phiên bản |

Khi chưa đăng nhập (401), trang tự chuyển về `login.html`.

## `/dev/mailbox` (backend, chỉ khi `MAIL_MODE=mailbox`)
Mở `http://localhost:5000/dev/mailbox`. Thư mới nhất nằm trên cùng.
| data-testid | Phần tử |
|---|---|
| `mailbox-title`, `mailbox-count` | Tiêu đề, số thư |
| `mail-list` | Danh sách thư |
| `mail-item` | Một thư, có thuộc tính `data-to="<email>"` |
| `mail-to`, `mail-subject`, `mail-otp`, `mail-created-at` | Người nhận, tiêu đề, **mã OTP**, thời gian |
| `mailbox-empty` | Khi chưa có thư |

Ví dụ lấy OTP mới nhất của một email: `css=[data-testid="mail-item"][data-to="a@example.com"] [data-testid="mail-otp"]` (phần tử đầu tiên khớp là thư mới nhất).
