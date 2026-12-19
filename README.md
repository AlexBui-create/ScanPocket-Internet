# ScanPocket Internet

Bộ thử nghiệm gồm trang quét trên iPhone, tiện ích Chrome và máy chủ chuyển mã qua Internet.

## 1. Triển khai máy chủ

1. Giải nén bộ này. Tạo repository GitHub mới, ví dụ `ScanPocket-Internet`.
2. Tải **nội dung bên trong** thư mục ScanPocket-Internet lên thư mục gốc repository. Cần thấy `package.json`, `server.cjs`, `mobile/` và `extension/`.
3. Trên Render, chọn New → Web Service và kết nối repository đó.
4. Chọn runtime Node, Build Command `npm install`, Start Command `npm start`. Chọn gói phù hợp rồi triển khai.
5. Sau khi triển khai xong, sao chép địa chỉ HTTPS của Web Service, ví dụ `https://scanpocket.onrender.com`.

GitHub Pages chỉ phục vụ tệp tĩnh. Máy chủ Node cần chạy trên dịch vụ Web Service. Render có thể thay đổi gói và giới hạn sử dụng. Xem https://render.com/docs/web-services.

## 2. Cài tiện ích Chrome trên máy tính

1. Giải nén ScanPocket-Extension.zip nếu bạn dùng gói tiện ích riêng.
2. Mở Chrome, nhập `chrome://extensions` vào thanh địa chỉ.
3. Bật **Developer mode**.
4. Chọn **Load unpacked**, chọn thư mục `extension` có `manifest.json` bên trong.
5. Có thể ghim ScanPocket Receiver vào thanh công cụ.

Đây là bản cài thủ công dành cho Chrome trên máy tính. Chrome trên iPhone không cài tiện ích Chrome máy tính theo cách này.

## 3. Ghép và nhập mã

1. Bấm biểu tượng tiện ích → **Mở bảng kết nối**.
2. Nhập địa chỉ HTTPS của máy chủ Render → **Tạo mã QR ghép nối**. Giữ tab bảng kết nối mở.
3. Dùng Camera iPhone quét QR trên màn hình máy tính và mở liên kết. Trang quét sẽ báo đã ghép. Dùng trang đó để quét sản phẩm.
4. Trên máy tính, mở webapp đích, bấm vào ô nhập văn bản.
5. Bấm biểu tượng tiện ích → **Chọn ô đang nhập làm ô nhận**.
6. Quét mã bằng iPhone. Mã được thêm vào ô đã chọn. Muốn đổi ô, chọn lại theo bước 4–5.

Nếu mất kết nối hoặc máy chủ khởi động lại, tạo QR mới và ghép lại. Nếu gửi lỗi trên điện thoại, dùng nút gửi lại khi trang quét còn mở. Giữ QR ghép nối riêng tư.

## Phạm vi bản thử nghiệm

- Hỗ trợ ô input văn bản thông thường, textarea và vùng chỉnh sửa trên trang chính. Một số webapp có thể bỏ qua sự kiện nhập. Trang nội bộ Chrome, iframe và ô dạng lưới vẽ như Google Sheets có thể không hoạt động.
- Excel trên máy tính và nhập trực tiếp vào ô lưới Google Sheets chưa được tích hợp. Có thể bổ sung bộ kết nối riêng cho các ứng dụng này.
- Phiên và hàng đợi nằm trong bộ nhớ của một máy chủ, hết hạn sau 24 giờ không hoạt động và mất khi máy chủ khởi động lại. Không dùng nhiều bản sao máy chủ cho bản này.
- Khi nhận thành công, tiện ích xác nhận và xóa mã khỏi hàng đợi. Khi tab nhận đóng hoặc ô không còn tồn tại, hãy chọn lại ô nhận.
- Đây là bản thử nghiệm. Chưa kiểm thử trực tiếp trên iPhone và Chrome của bạn. Không nên dùng làm hệ thống lưu trữ dữ liệu duy nhất.

## Chạy thử cục bộ

Với Node.js 20 trở lên, chạy `npm start` và mở `http://localhost:8080`. Để ghép iPhone qua Internet, dùng địa chỉ HTTPS đã triển khai.

Thư viện ZXing đi kèm dùng Apache License 2.0. Xem các tệp ZXING-LICENSE.txt.
