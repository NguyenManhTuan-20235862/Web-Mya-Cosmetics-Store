# Chặng 40 · Dữ liệu và API Nhà cung cấp · 17/12/2026

**Đã kiểm cục bộ phần danh mục BE-07.** Công nợ trong BE-07 chưa triển khai; FE-05 và nghiệm thu chủ shop vẫn mở.

## Phạm vi

- Migration 024 bổ sung hồ sơ và nhóm phẳng trên bảng suppliers hiện có. Liên kết SKU và purchase_receipts.supplier_id dùng lại nguyên UUID. Không tự suy ra mã hoặc ngày tạo của hồ sơ cũ: API trả code/createdAt null với các dòng chưa đối soát; bộ chọn cũ vẫn dùng được.
- Mã mới cấp dạng NCC000001 từ document_counters, cùng giao dịch với lưu hồ sơ. Trùng tên sau chuẩn hóa bị chặn, rollback không ăn số. Gửi lại đúng requestId và nội dung trả cùng NCC; không tạo trùng. Mã đã gán bất biến. Khi cutover cần đối soát mã KiotViet theo UUID, ghi nhận ngoại lệ và xác nhận số cuối bộ đếm trước khi dùng mã thật. Chưa đối soát dữ liệu thật.
- API danh sách, tìm, lọc nhóm và phân trang ổn định; chi tiết, tạo/sửa và nhóm NCC. Sửa dùng expectedVersion để không ghi đè bản mới. Staff có supplier.view chỉ đọc thông tin cơ bản; Admin mới tìm điện thoại/ghi chú, đọc thông tin liên hệ/định danh và ghi. API ghi kiểm tra Origin; audit không lưu giá trị riêng tư.
- Không mở xóa/ngừng hoạt động, import, báo cáo hoặc công nợ. Chưa có màn quản lý hay form dùng chung. Chính sách cấp quyền Staff chi tiết, vùng địa chỉ và tích hợp Nhập hàng sẽ xử lý ở bước sau.

## Kết quả

- **40/40 ca tích hợp** trên DB PostgreSQL 18/ICU thử riêng. [Ca Nhà cung cấp](../../../tests/integration/supplier-directory.test.ts) kiểm migration lên/xuống/lên trước khi có hồ sơ mới, chặn xuống khi sẽ mất dữ liệu; giữ UUID, liên kết SKU và tên trên phiếu cũ sau đổi tên; kiểm quyền, tạo đồng thời, retry, mã, số 0 đầu, ghi chú và cập nhật xung đột.
- Đã sinh lại API client, TypeScript server/web/client, ESLint và git diff --check đạt. Đã dừng DB thử.
- Chưa chạy migration trên DB thật, không deploy và không đổi lịch dự án.
