---
name: mya-origin-integration
description: Triển khai hoặc rà soát tích hợp Store–Origin của Mya: API catalog/giá/tồn cho website, nhận đơn web thành phiếu đặt, khách hủy đơn, outbox sự kiện, đối soát.
---

1. Đọc ADR 0002, 0005, 0011, 0013, 0016 và phần kỹ thuật ARC-07 khi đã có. Store là nguồn của catalog, giá (Bảng giá chung) và tồn. Origin giữ nội dung web và coupon. Không sửa dữ liệu Origin trực tiếp từ Store.
2. Dữ liệu cho web:
   - Chỉ SKU đang kinh doanh có đơn vị cơ bản bật Bán trực tiếp.
   - Tồn khả dụng web = tồn thực tế − lượng phiếu đặt chưa xử lý, tối thiểu 0.
   - Trả mức Còn hàng / Sắp hết (≤5) / Hết hàng, không trả số lượng hay giá vốn.
3. Nhận đơn web:
   - Tạo Phiếu đặt, idempotent theo Mã đơn web.
   - Ghép khách theo SĐT: 1 khách thì gắn; 0 thì tạo mới; nhiều thì Khách lẻ kèm cảnh báo.
   - Kiểm tồn khả dụng và giá tại lúc nhận.
   - Coupon thành giảm giá toàn phiếu, mã coupon ghi vào ghi chú. Phí giao hàng và tiền trả trước chuyển sang phiếu.
   - Khách tự hủy chỉ khi phiếu đặt chưa có hóa đơn và chưa trả trước.
4. Sự kiện:
   - Ghi outbox trong cùng transaction với thay đổi tồn, giá, trạng thái kinh doanh, phiếu đặt, hóa đơn, vận đơn của đơn web. Mục tiêu Origin phản ánh ≤1 phút.
   - Ánh xạ 6 trạng thái web: Chờ xác nhận, Đang chuẩn bị, Đang giao, Đã giao, Đã hủy, Hoàn trả.
   - Mỗi đêm đối soát đầy đủ.
5. Xác thực máy–máy, giới hạn tốc độ, không ghi bí mật vào log. Kiểm thử bằng fixture local; không gọi Origin thật hay dữ liệu khách thật khi chưa được duyệt.
