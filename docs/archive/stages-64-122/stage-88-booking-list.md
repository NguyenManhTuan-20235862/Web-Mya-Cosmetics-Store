# Chặng 88 · Danh sách Phiếu đặt

**Chủ shop đã nghiệm thu ngày 20/12/2026.** Xem [tổng hợp chặng 87–92](stage-92-booking-pos-handoff.md).

- Dữ liệu thật trong môi trường thử: mã phiếu, trạng thái, người tạo, mã đơn web nếu có, hàng hóa và thông tin khách từ snapshot theo quyền. Chỉ mở một chi tiết tại một thời điểm.
- Tìm literal theo mã phiếu, mã đơn web, mã/tên SKU, mã/tên khách theo quyền, không phân biệt dấu. Không đưa số điện thoại vào URL hoặc làm tiêu chí suy đoán liên kết khách.
- Lọc nhiều trạng thái, khoảng ngày theo giờ Việt Nam; 10/20/50/100 phiếu mỗi trang. Thứ tự ngày tạo và ID giảm dần, phạm vi chủ phiếu được áp dụng trước lọc/phân trang.
- Chưa đưa bộ lọc hoặc cột nguồn vận đơn, phương thức thanh toán và người nhận đặt vào sử dụng khi chưa có nguồn nghiệp vụ. Không đổi quyền production hoặc trạng thái kho/tiền.
