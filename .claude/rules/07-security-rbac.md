---
paths:
  - "apps/server/src/**/*.ts"
  - "apps/web/src/**/*.tsx"
  - "tests/e2e/**/*.ts"
---

# Bảo mật và RBAC

- Kiểm quyền tại API cho cả đọc và ghi. Ẩn nút trên FE là hành vi giao diện. Kiểm thử gọi trực tiếp API bằng vai trò thiếu quyền.
- Giữ OIDC, cookie session và kiểm tra Origin của ứng dụng. Khi đổi phạm vi truy cập, rà tài liệu OpenAPI, quyền tải PDF và thông tin được trả về hoặc ghi log.
- ADMIN/WAREHOUSE ghi kho theo quyền hiện có. ACCOUNTING đọc chứng từ. ORDERS không được hoàn thành phiếu nhập. Đọc controller để xác nhận từng endpoint.
