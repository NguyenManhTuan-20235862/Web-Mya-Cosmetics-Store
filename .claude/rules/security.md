---
paths:
  - "apps/server/src/bootstrap/**/*.ts"
  - "apps/server/src/modules/identity/**/*.ts"
  - "apps/server/src/modules/documents/**/*.ts"
  - "apps/server/src/modules/origin-integration/**/*.ts"
  - "apps/web/src/app/**/*"
  - "tests/integration/*security*.ts"
---

# Đăng nhập và quyền

- Chỉ có hai vai trò: `ADMIN` (chủ shop, toàn quyền) và `STAFF` (mặc định không có quyền, chỉ có quyền được cấp). Quyền đọc lại từ DB ở mỗi yêu cầu (ADR 0004, [danh mục quyền](../../docs-spec/07-management/employee-permission-catalog-v0.2.md)).
- Staff chỉ thấy chứng từ của mình trừ khi có quyền xem của người khác. Chứng từ ngoài phạm vi trả 404.
- Chỉ Admin: giá vốn, lợi nhuận, sổ quỹ, COD và nợ hãng, hoàn tiền, hủy hóa đơn giao, phân công, sửa người bán sau khi lập, thiết lập/tổng quan giao hàng, xuất vận đơn/phiếu trả, giảm giá tại quầy hoặc giao trực tiếp, hủy chứng từ có tác động kho/tiền/nợ. ADR 0022 cho Staff giao hàng/nhận trả khi đủ quyền và phạm vi; không mở quyền tài chính.
- Quyền áp dụng cho cả bộ lọc, dòng tổng, tùy chọn lọc và file xuất. Lọc theo trường không được xem thì trả 403, không trả danh sách rỗng.
- Endpoint mới phải qua `tests/integration/stage-145-security.test.ts`: chưa đăng nhập 401, thiếu quyền 403, sai Origin 403, module tắt 404. Thêm giá trị mẫu cho tham số mới thay vì nới điều kiện.
- Giữ OIDC, cookie phiên và kiểm Origin. API cho Origin dùng tài khoản máy–máy riêng, không dùng phiên người dùng.
- Tệp và PDF kiểm lại quyền trên chứng từ gốc mỗi lần tải. Ảnh tải lên phải qua bước kiểm cấu trúc và giải mã.
- File xuất CSV/Excel đi qua `common-export` để chặn công thức.
