# Chặng 9 · Hoàn thiện HH20 · 16/12/2026

**HH20 đã qua kiểm thử cục bộ và được chủ shop nghiệm thu ngày 16/12/2026. Chưa deploy.**

- API yêu cầu nhóm hàng có thật khi tạo hàng đơn, tạo biến thể, thêm SKU cùng loại hoặc sao chép. Form thêm SKU chọn trước nhóm của SKU gốc; form sao chép chỉ điền sẵn nếu mọi SKU nguồn cùng nhóm. SKU cũ chưa phân nhóm vẫn sửa được và không bị đổi nhóm tự động.
- Cho chọn nhiều NCC khi tạo hàng đơn/biến thể hoặc sửa SKU. API yêu cầu quyền ghi hàng tương ứng và `supplier.view`. Trên danh sách hàng, người thiếu quyền không thấy tên, ID, tùy chọn lọc hay nút sửa NCC. Dùng danh mục có sẵn, không mở tạo/sửa hồ sơ NCC trong form.
- Hoàn tất phiếu nhập vẫn tự liên kết NCC. Việc bỏ liên kết trên hàng không thay đổi tên NCC, bản chốt, thẻ kho, tồn hay PDF phiếu đã hoàn thành.
- Sinh lại client; lint, typecheck, build đạt. Unit 25/25, integration 115/115, UI 84/84, E2E 9/9. PostgreSQL, đăng nhập và kho đối tượng đều dùng fixture cô lập.
- Không chạy migration trên dữ liệu thật. Ảnh HH21, quy đổi HH23 và áp dụng cả nhóm HH25 chưa làm trong đợt này.
