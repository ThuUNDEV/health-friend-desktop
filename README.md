# Mizuki Hub cho máy tính

App cài đặt cho Windows và Linux của [Mizuki Hub](https://health-friend-4569a.web.app) (trước đây là Health Friend). Đây chỉ là vỏ Electron mở thẳng bản web; giao diện và tính năng nằm ở bản web và tự mới khi bản web được cập nhật. Repo này không chứa dữ liệu người dùng. Chỉ tài khoản được cấp quyền mới đọc và ghi được dữ liệu.

## Cài đặt

Tải ở [Releases](https://github.com/ThuUNDEV/health-friend-desktop/releases/latest): Windows dùng `.exe`, Ubuntu và Debian dùng `.deb`, Linux khác dùng `.AppImage`. File cài chưa ký số nên Windows SmartScreen sẽ cảnh báo ở lần cài đầu.

App tự tải bản mới từ Releases (`update.js`) rồi hỏi trước khi cập nhật.

## Phát triển

- `npm install && npx install-electron && npm start`. Đặt `HEALTH_FRIEND_URL` để mở địa chỉ khác, ví dụ `http://localhost:5173/`.
- `npm test`, `npm run dist:win`, `npm run dist:linux`.
- **Phát hành:** tăng `version` trong `package.json` rồi đẩy lên `main`. GitHub Actions đóng gói, cài thử, thử tự cập nhật trên Windows và Linux rồi mới đưa lên Releases. Không tăng `version` thì không có bản mới.

## Đăng nhập

Google không cho đăng nhập trong cửa sổ Electron. App mở trình duyệt mặc định tới `/?desktop-login=<cổng>&state=<mã>` của bản web; trang đó gửi Google ID token về `http://127.0.0.1:<cổng>` (`login.js`).

## Đổi tên

Từ 1.3.0 app tên Mizuki Hub. Thư mục dữ liệu vẫn là `Health Friend` (`app.setPath` trong `main.js`) để bản cập nhật không đăng xuất hay quên cỡ cửa sổ.
