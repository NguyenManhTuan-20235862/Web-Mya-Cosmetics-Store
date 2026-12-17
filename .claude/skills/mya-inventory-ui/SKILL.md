---
name: mya-inventory-ui
description: Thiết kế hoặc triển khai màn hình nghiệp vụ của Mya (hàng hóa, mua hàng, kiểm kho, đơn hàng, POS, sổ quỹ, báo cáo, thiết lập) theo Screen Spec trong docs-spec và các ADR đã chốt.
---

1. Đọc Screen Spec của màn trong `docs-spec/02-screen-specs/`, AC/TC tương ứng, rồi các ADR và DEC liên quan trong `docs/adr/` và `docs-spec/07-management/decision-log.md`. Xem `docs/progress/` để biết hạng mục đã làm. Xem feature trong `apps/web/src/features` và route trong `apps/web/src/main.tsx`.
2. Chỉ bật phần thuộc phạm vi ADR 0006 và các ADR sau. Mục "Hoãn" hoặc "Ẩn" không hiện nút, menu hay cột. Mục Pending chỉ thiếu ảnh tham chiếu thì tự thiết kế theo mẫu dùng chung (DEC-SET-001). Mục Pending nghiệp vụ chưa có DEC thì dừng và báo.
3. Giữ trình tự thao tác của người dùng. Danh sách có tiêu đề, tìm kiếm, bộ lọc và bảng. Tách màn lập phiếu khỏi danh sách khi đặc tả yêu cầu. Thể hiện rõ lưu tạm, hoàn thành và hủy; hủy theo ma trận ADR 0014, có lý do và hộp xác nhận nêu tác động.
4. Áp dụng `docs/frontend-design-system.md` và nhận diện riêng của Mya. Kiểm tra vùng cuộn bảng, thứ tự tab, focus, nhãn form, trạng thái tải/rỗng/lỗi/thiếu quyền. Cột giá vốn và lợi nhuận chỉ hiện với Admin.
5. Đối chiếu API trước khi nối giao diện. Nếu thiếu endpoint hoặc trường dữ liệu, nêu chỗ thiếu và ảnh hưởng. Dữ liệu mẫu chỉ dùng trong bản mẫu hoặc test được đánh dấu.
6. Khi sửa luồng thật, kiểm tra qua điểm vào thông thường và chạy E2E liên quan. Luồng hồi quy chính: tạo SKU → nhập hàng → bán/giao (xuất khi Đã lấy hàng) → trả hàng → Sổ quỹ → báo cáo.
