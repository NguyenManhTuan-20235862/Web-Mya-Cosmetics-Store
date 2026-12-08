# Luồng hàng hóa

Nguồn chuẩn: [SCR-PRODUCT-001](../../../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), mục 2–6, 16–18.

- Danh sách → tìm/lọc → mở cha/SKU → chi tiết.
- Tạo → nhập dữ liệu → kiểm validation → lưu thành công → cập nhật danh sách hoặc mở form tiếp.
- Copy → Product mới; thêm cùng loại → SKU mới trong Product hiện tại. Tồn đầu 0.
- Chỉnh sửa → áp dụng đúng whitelist nếu chọn checkbox; nhánh lan truyền chưa hoàn thiện phải hoãn.
- Từ Kiểm kho → tạo SKU đơn thành công → thêm SKU, thực tế null.
- Xóa/chuyển trạng thái/In tem/bulk mutation: deferred.

Điều kiện và nhánh lỗi xem đặc tả chính, không tự thêm nghiệp vụ.
