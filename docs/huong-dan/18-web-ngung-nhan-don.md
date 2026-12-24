# Lỗi: website tạm ngừng nhận đơn

![Tổng quan Store, dữ liệu mẫu](anh/18-web-ngung-nhan-don.png)

- Nếu web báo không mua được/tạm ngừng, bảo khách thử lại sau. Chưa có xác nhận Store thì không coi là đã nhận đơn.
- Admin kiểm Tổng quan và đối soát tích hợp nếu module Origin đang bật, đọc cảnh báo kết nối/kết quả đơn; báo người triển khai nếu chưa đồng bộ hoặc lệch.
- Kiểm mã đơn website/phiếu đặt trước khi ghi thủ công. Không tạo trùng hoặc sửa tồn Origin.
- Store tiếp tục bán tại quầy nếu hoạt động. Không bật production, nới quyền hoặc sửa dữ liệu để ép nhận đơn qua lỗi.

Ảnh minh họa nơi bắt đầu kiểm tra, không giả lập mất kết nối thật.
