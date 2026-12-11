# ADR 0004 · Phân quyền Admin/Staff theo từng tài khoản

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-03 trong lịch dự án), người quyết định: chủ dự án.

**Hiệu lực** · Áp dụng ngay cho thiết kế danh mục quyền (ARC-03), bảng quyền (DB-05) và kiểm tra quyền ở backend (BE-03).

## Bối cảnh

- SFB-09 và [Thiết lập Quản lý người dùng](../../docs-spec/02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) đã chốt các nguyên tắc sau:
  - Chỉ có hai vai trò đăng nhập là Admin và Staff (câu 50).
  - Staff được cấp quyền riêng theo từng tài khoản (câu 52). Không có vai trò tùy chỉnh (câu 53).
  - Mỗi quyền được chọn bằng checkbox theo nhóm module (câu 55–60), với quyền riêng cho dữ liệu nhạy cảm (câu 75–81).
  - Backend kiểm tra mọi API được bảo vệ, và khi quyền thay đổi thì áp dụng ngay cho cả phiên đang đăng nhập (câu 83–85).
- Các điểm còn Pending:
  - P08: chi tiết quyền con.
  - P09: cơ chế bổ sung thêm Admin.
  - P10: ma trận quyền kỹ thuật và mapping API.
- [Danh mục quyền sơ bộ v0.1](../../docs-spec/07-management/employee-permission-catalog-v0.1.md) đang ở trạng thái PROPOSED.
- Code Store hiện dùng 4 vai trò cố định: `ADMIN`, `WAREHOUSE`, `ORDERS`, `ACCOUNTING` (`apps/server/src/platform/db.ts`, `Role`).
  - Mỗi endpoint kiểm tra quyền bằng danh sách vai trò (`apps/server/src/bootstrap/controller.ts`).
  - Vai trò được đọc lại từ DB ở mỗi request (`apps/server/src/modules/identity/session.ts`, `require`).
  - Ba vai trò ngoài `ADMIN` chỉ xuất hiện trong dữ liệu seed dev.

## Quyết định

1. **Một Admin duy nhất là chủ shop.** Mọi tài khoản khác là Staff. Tài khoản Admin này không bị ngừng hoạt động hay hạ quyền. Ở các đặc tả, "chỉ chủ shop" và "chỉ Admin" được hiểu như nhau cho tới khi mở lại P09, sau go-live.
2. **Danh mục quyền v0.1 là bản nền** cho P08.
   - Ở ARC-03, agent-architect bổ sung phần còn thiếu: quyền cho 7 báo cáo, Sổ quỹ, Thiết lập và mapping endpoint (P10).
   - Chủ dự án duyệt bản cuối trước khi bắt đầu BE-03.
   - Chức năng đã loại khỏi phạm vi không xuất hiện trong danh mục quyền (câu 88).
3. **Không có mẫu quyền.** Staff mới không có quyền nào (deny-by-default). Admin tick từng quyền. Ba vai trò `WAREHOUSE`, `ORDERS`, `ACCOUNTING` bị bỏ khi chuyển sang mô hình mới.
4. **Phạm vi xem mặc định là "chỉ của mình".** Khi có quyền xem một loại chứng từ, Staff chỉ thấy chứng từ do mình tạo hoặc phụ trách. "Xem của người khác" và "sửa của người khác" là hai quyền riêng do Admin cấp.

## Hệ quả

- **DB-05:**
  - Thêm bảng quyền theo tài khoản.
  - Cột vai trò chỉ còn hai giá trị: Admin và Staff.
  - Dữ liệu cũ: `ADMIN` chuyển thành Admin. Các vai trò còn lại chuyển thành Staff không có quyền nào, và seed dev được viết lại.
- **BE-03:**
  - Mọi endpoint chuyển từ danh sách vai trò sang mã quyền.
  - Truy vấn danh sách và chi tiết chứng từ phải lọc theo phạm vi "của mình / của người khác".
  - Quyền xem trường nhạy cảm (giá vốn, lợi nhuận, công nợ) được kiểm tra ở API, không chỉ ẩn trên giao diện.
- **Hướng triển khai đề xuất cho ARC-03, chưa phải quyết định:**
  - Quyền lưu trong DB của Store và đọc lại ở mỗi request như hiện nay để đáp ứng câu 85. Keycloak chỉ lo đăng nhập.
- **Vẫn Pending:** P09 (thêm Admin), P07 (giới hạn truy cập theo khung giờ), P01–P06 (giao diện chi tiết của trang Quản lý người dùng).
