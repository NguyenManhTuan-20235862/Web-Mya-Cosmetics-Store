# Chặng 94–95 · Thiết lập và danh sách Sổ quỹ

- [x] Chủ shop đã nghiệm thu thiết lập tài khoản và danh sách Sổ quỹ cho Admin ngày 20/12/2026. Xem [kết quả chặng 93–98 và phần còn mở](stage-98-cashbook-acceptance.md).

- 049 mở rộng quỹ POS hiện có để chứa quỹ tiền mặt theo kho / tài khoản ngân hàng cấp cửa hàng. Không tạo quỹ, không cấy số dư, không chuyển chứng từ cũ. Admin tạo/sửa/ngừng/kích hoạt, chọn mặc định ngân hàng hoặc xóa quỹ chưa phát sinh. Số tài khoản là chuỗi, audit che số tài khoản. Danh mục ngân hàng thử là danh mục nội bộ giới hạn, không tích hợp ngân hàng. Số dư thực ngân hàng và nhập số dư đầu kỳ không mở.
- Trang có dữ liệu từ API cho fixture cô lập; màn xem thử chế độ showcase giữ riêng. Danh sách tìm mã literal, lọc quỹ/hướng/ngày Việt Nam, phân trang, đọc chi tiết nguồn POS/Phiếu nhập. Số tiền được truyền bằng chuỗi; KPI theo quỹ và kỳ, không phụ thuộc bộ lọc tìm kiếm/hướng.
- API mới chỉ có phiên Admin trên fixture loopback, `NODE_ENV=test`, `LOCAL_POS_FIXTURE=1`, DB `*_test`. UI DEV chỉ hiện khi phiên xác nhận gate. Không bật trên production. Không đánh dấu DB-11/BE-18/FE-16 đã nghiệm thu đầy đủ.
