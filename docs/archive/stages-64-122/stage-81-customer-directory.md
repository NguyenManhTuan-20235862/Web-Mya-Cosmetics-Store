# Chặng 81: Danh sách Khách hàng

Căn cứ [SCR-CUS-001](../../../docs-spec/02-screen-specs/khach-hang/SCR-CUS-001.md), [ADR 0004](../../adr/0004-rbac-admin-staff.md) và Chặng 80. BE-13 và FE-11 còn mở cho các chặng sau.

- [x] `/customers` dùng dữ liệu PostgreSQL qua API thật, không dùng hồ sơ mẫu ở môi trường vận hành.
- [x] Tìm mã và tên không phân biệt hoa/thường, có hoặc không dấu tiếng Việt; hỗ trợ số điện thoại chính/phụ khi có quyền. Ký tự đặc biệt là ký tự thường, không phải mẫu tìm kiếm.
- [x] Lọc trạng thái và khoảng ngày tạo (ngày Việt Nam, bao gồm cả hai đầu); mặc định tất cả và mới tạo trước. Phân trang 10/20/50/100, mặc định 20, thứ tự ổn định theo ngày và UUID.
- [x] Chi tiết mở ngay dưới dòng, có người/ngày tạo; địa chỉ chỉ lấy loại PROFILE đang hoạt động. Không trả địa chỉ giao hàng hoặc xuất hóa đơn trong chặng này.
- [x] Quyền: chủ shop truy cập; Staff không có quyền mặc định. `customer.view` cho danh mục dùng chung; `customer.sensitive.view` phụ thuộc quyền xem để đọc điện thoại và địa chỉ, và thêm điện thoại vào phạm vi tìm kiếm. API chỉ chọn cột được phép, không trả số tiền. Quyền áp dụng trên yêu cầu máy chủ kế tiếp.
- [x] Hợp đồng OpenAPI: POST tìm kiếm chỉ đọc để từ khóa không nằm trong URL, kiểm Origin; GET hồ sơ theo UUID. API dùng no-store. Migration 042 thêm hai mã quyền, không cấp sẵn cho Staff, và chỉ mục thứ tự danh sách; không sửa hồ sơ. Không cho rollback nếu quyền đã được cấp.
- [ ] Chưa bật: tạo/sửa, sinh mã, cảnh báo trùng trên form, địa chỉ nhận hàng, đổi trạng thái, bộ lọc người tạo/khu vực, tìm nâng cao, tùy chọn cột, xuất/nhập file, lịch sử và công nợ. Không có nút hay số liệu mẫu cho các phần này.

Đã chạy lint, typecheck, build, 62 unit, 8 ca PostgreSQL 18, 9 ca Chromium UI và 1 ca Chromium xuyên API/PostgreSQL. Ca xuyên hệ thống dùng ma trận quyền của chủ shop, xác nhận tìm tên không dấu và chỉ tìm theo số phụ sau khi cấp quyền liên hệ.

Kiểm thử trên dữ liệu giả lập, không chạy migration hay deploy lên môi trường thật.
