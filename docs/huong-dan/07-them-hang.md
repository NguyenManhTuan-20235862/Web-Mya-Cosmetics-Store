# Thêm hàng hóa (Admin)

![Hộp thoại tạo hàng hóa](anh/07-them-hang.png)

1. Vào **Hàng hóa → Danh sách hàng hóa**, bấm **Tạo mới → Hàng hóa**. Tìm mã/tên/mã vạch trước để tránh trùng.
2. Nhập tên, SKU theo quy tắc shop (hoặc để hệ thống sinh nếu hỗ trợ), đơn vị cơ bản, nhóm, thông tin và giá được phép; kiểm mã vạch và trạng thái. Ảnh phải hợp lệ.
3. Bấm **Lưu hàng hóa** một lần. Tìm lại SKU, kiểm thông tin và giá đã lưu.
4. Có hàng thực tế thì dùng [nhập hàng](08-nhap-hang.md) hoặc kiểm kho; không chỉnh số tồn trực tiếp.

**Kiểm tra:** SKU duy nhất, trạng thái và đơn vị đúng; không sửa mặt hàng cũ thành mặt hàng khác.

## Chặng 170 — Thiết lập giá (Admin)

Mở Thiết lập giá: danh sách giá chung theo SKU và từng đơn vị bán, mặc định 20 dòng; chọn 10/20/50/100. Chọn một hay nhiều bảng giá phụ ở khung bên trái rồi **Áp dụng** để thêm cột; ô chưa có giá riêng để trống. Bỏ hết bảng phụ để về giá chung. Lọc nhiều nhóm kể cả nhóm con, tồn theo định mức/còn/hết; so giá chung với vốn hoặc giá nhập cuối nếu được xem giá nguồn, dữ liệu nguồn thiếu không lấy 0. Bật/tắt cột theo tài khoản (Tồn kho mặc định ẩn). Sửa giá đúng cột bảng phụ, rời ô để tự lưu; báo xung đột thì tải lại, không ghi đè. Mặt hàng của từng bảng vẫn dùng cho thao tác hàng loạt hiện có.
