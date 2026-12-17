# ADR 0008 · Tab Thông tin hàng hóa

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-09 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

HH20 và HH10 còn mở các điểm sau:

- trường nào bắt buộc;
- giá trị của Loại hàng;
- cờ Bán trực tiếp đặt theo SKU hay theo đơn vị;
- quyền tạo nhanh nhóm hàng, thương hiệu, vị trí.

Một số điểm đã chốt từ trước (PRD-DEC-30/33/34/35):

- Barcode tùy chọn và không trùng giữa các mã hàng.
- Mỗi hàng hóa có tối đa một thương hiệu.
- Một hàng hóa có thể có nhiều NCC.
- Một SKU có thể có nhiều vị trí trong một kho.

## Quyết định

1. **Trường bắt buộc** gồm Tên hàng, Nhóm hàng và Đơn vị cơ bản.
   - Các trường còn lại là tùy chọn: barcode, thương hiệu, NCC, vị trí, trọng lượng.
   - Trọng lượng lưu theo gram (số nguyên). Người dùng nhập theo g hoặc kg, hệ thống tự quy đổi.
   - NCC được tự gắn vào hàng hóa khi phiếu nhập hoàn thành và vẫn sửa tay được.
2. **Loại hàng:** mọi mã hàng đều là Hàng hóa có tồn kho. Ẩn trường, cột và bộ lọc Loại hàng; không làm Dịch vụ hay Combo.
3. **Bán trực tiếp đặt theo từng đơn vị**, mặc định bật.
   - Màn bán (POS, Đặt hàng, Hóa đơn) chỉ cho chọn đơn vị đang bật cờ của SKU đang kinh doanh.
   - Website chỉ hiện SKU đang kinh doanh có đơn vị cơ bản bật cờ.
   - Nhập hàng, Trả hàng nhập và Kiểm kho không phụ thuộc cờ này.
   - Bộ lọc Bán trực tiếp ở danh sách (HH10) lấy theo cờ của đơn vị cơ bản.
4. **Tạo nhanh.**
   - Staff có quyền tạo hoặc sửa hàng hóa được tạo mới nhóm hàng, thương hiệu và vị trí ngay trong form.
   - Từ form chỉ được tạo mới, không sửa hay xóa.
   - Sửa, xóa và đổi nhóm cha chỉ làm được ở Thiết lập Hàng hóa, và chỉ Admin.

## Hệ quả

- Không tạo bảng hay danh mục Loại hàng. DB-03 bỏ phần product types.
- Origin dùng Nhóm hàng làm danh mục website, nên hàng hóa nào cũng có danh mục.
- Danh mục quyền (ARC-03) có quyền tạo nhanh đi kèm quyền tạo/sửa hàng hóa, không tách thành quyền riêng.
