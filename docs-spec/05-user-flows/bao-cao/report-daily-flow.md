# User flows — Báo cáo cuối ngày

1. Mở menu → kiểm quyền → mở Cuối ngày → mặc định Bán hàng, ngày hiện tại, dọc, cơ sở thanh toán → tải kết quả đọc → hiển thị Data/Empty/Error.
2. Đổi mode → xác định điều kiện còn hợp lệ → chọn kỳ/giờ/cơ sở ngày tương ứng → kiểm tra → tạo snapshot mới → trang 1 (PROPOSED) → render. Thất bại hiển thị rõ, không gắn nhãn bộ lọc mới cho dữ liệu cũ.
3. Chọn khách/nhân viên/người tạo/phương thức → kết hợp AND giữa nhóm và OR trong nhóm → backend áp scope → trả tổng toàn tập → viewer phân trang. Người không quyền không nhận dữ liệu qua tổng.
4. Xem giấy → đổi dọc/ngang, zoom, fullscreen, tìm nội dung, nhập trang → chỉ đổi trình bày → dữ liệu và tổng giữ nguyên.
5. Xuất PDF/Excel hoặc In → xác thực quyền hiện tại + snapshot còn truy xuất → thực thi một yêu cầu → nhận file/print dialog → audit xuất nhạy cảm → nếu lỗi thử lại hoặc refresh. Hủy in không sửa dữ liệu.
6. Refresh → snapshot mới cùng điều kiện → nếu nguồn thay đổi thì số liệu có thể đổi; vẫn không thay đổi nguồn. Không lưu báo cáo thành hồ sơ giao dịch.
7. Người không quyền → không truy xuất, không export qua URL/API; quyền thay đổi sau preview → backend recheck khi export (PROPOSED kỹ thuật).

[Screen](../../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) · [Viewer](../../03-feature-specs/common/FT-COMMON-005-report-viewer.md)
