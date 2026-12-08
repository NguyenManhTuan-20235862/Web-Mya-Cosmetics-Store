---
name: mya-inventory-ui
description: Thiết kế hoặc triển khai màn hình hàng hóa, nhập hàng, kiểm kho và đơn hàng của Mya theo các luồng đã khảo sát từ KiotViet.
---

1. Đọc màn và trạng thái tương ứng trong `docs/kiotviet-inventory-spec.md`, rồi xem feature trong `apps/web/src/features` và route trong `apps/web/src/main.tsx`.
2. Giữ trình tự thao tác của người dùng. Danh sách có tiêu đề, tìm kiếm, bộ lọc và bảng. Tách màn lập phiếu khỏi danh sách khi đặc tả yêu cầu. Thể hiện rõ xem, lưu tạm, xác nhận và hoàn thành.
3. Áp dụng nhận diện riêng của Mya. Dùng chữ, màu, lưới và biểu tượng nhất quán. Kiểm tra vùng cuộn của bảng, thứ tự tab, focus, nhãn form và trạng thái tải, rỗng, lỗi, thiếu quyền.
4. Đối chiếu API trước khi nối giao diện. Nếu thiếu API sửa nháp, bộ lọc phía server hoặc dữ liệu dòng phiếu, nêu chỗ thiếu và ảnh hưởng. Dữ liệu mẫu chỉ dùng trong bản mẫu hoặc test được đánh dấu.
5. Khi sửa luồng thật, kiểm tra qua điểm vào thông thường và chạy E2E liên quan. Ưu tiên luồng tạo SKU → nhập hàng → đối chiếu tồn → mở PDF.
