---
name: mya-inventory-ui
description: "Dựng hoặc sửa màn hình của Mya Store: danh sách, chi tiết, form lập phiếu, POS, sổ quỹ, báo cáo, thiết lập. Dùng khi thay đổi giao diện trong apps/web."
---

1. **Đọc:** Screen Spec của màn trong `docs-spec/02-screen-specs/`, AC/TC trong `docs-spec/06-testing/`, ADR liên quan. Xem code hiện có trong `apps/web/src/features` và `apps/web/src/app/routes.tsx`; phần lớn màn đã chạy thật nên sửa tiếp, không dựng lại.
2. **Phạm vi:** mục "Hoãn" hoặc "Ẩn" không hiện nút, menu hay cột. Pending chỉ thiếu chi tiết giao diện thì tự thiết kế theo mẫu dùng chung. Thiếu quyết định nghiệp vụ thì dừng và hỏi.
3. **API:** đối chiếu `docs/openapi.yaml` trước khi nối. Thiếu endpoint hoặc trường thì nêu rõ thiếu gì; không điền số giả vào màn chạy thật.
4. **Dựng theo mẫu:** hai trang mẫu là Nhà cung cấp (danh sách) và Lập phiếu nhập (form). Dùng khung `.work-*` và token theo `docs/frontend-design-system.md`.
   - Danh sách: ô tìm, bộ lọc, bảng, phân trang, chi tiết mở ngay dưới dòng.
   - Lập phiếu: hàng bên trái, thông tin và tổng tiền bên phải, nút lưu luôn thấy được.
   - Lưu tạm, Hoàn thành và Hủy tách rõ. Hủy có lý do và hộp xác nhận nêu tác động (ADR 0014).
5. **Mượn từ KiotViet** trình tự thao tác quen thuộc, không mượn hình ảnh, biểu tượng hay nội dung ngoài phạm vi.
6. **Kiểm:**
   - Admin và Staff, thiếu quyền, rỗng, lỗi, đang gửi, dữ liệu dài.
   - 390, 768 và 1440 px; bàn phím; focus.
   - Giá vốn và lợi nhuận chỉ Admin thấy.
   - Chạy `tests/ui` của màn; đổi luồng thật thì chạy thêm e2e liên quan. Gửi ảnh chụp khi cần người dùng duyệt.
