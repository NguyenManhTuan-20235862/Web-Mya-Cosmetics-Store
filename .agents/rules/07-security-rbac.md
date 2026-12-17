---
paths:
  - "apps/server/src/**/*.ts"
  - "apps/web/src/**/*.{ts,tsx}"
  - "tests/e2e/**/*.ts"
---

# Bảo mật và RBAC

- Kiểm quyền tại API cho cả đọc và ghi. Ẩn nút trên FE chỉ là hành vi giao diện. Kiểm thử gọi trực tiếp API bằng vai trò thiếu quyền.
- Giữ OIDC, cookie session và kiểm tra Origin của ứng dụng. Khi đổi phạm vi truy cập, rà tài liệu OpenAPI, quyền tải PDF và thông tin được trả về hoặc ghi log.
- Mô hình đích theo ADR 0004:
  - Một Admin là chủ shop; mọi người khác là Staff, deny-by-default, quyền theo danh mục quyền (ARC-03).
  - Staff mặc định chỉ thấy chứng từ của mình.
  - Giá vốn và lợi nhuận chỉ Admin.
  - Hủy có tác động kho, tiền hoặc công nợ chỉ Admin (ADR 0014).
  - Vai trò được đọc lại từ DB mỗi request.
- Code hiện còn vai trò cũ ADMIN/WAREHOUSE/ORDERS/ACCOUNTING (`controller.ts`) cho tới khi làm xong DB-05/ARC-03. Khi sửa endpoint cũ, giữ đúng quyền đang có và không thêm phụ thuộc mới vào vai trò cũ.
