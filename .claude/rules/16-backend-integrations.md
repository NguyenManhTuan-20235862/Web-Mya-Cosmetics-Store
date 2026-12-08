---
paths:
  - "apps/server/src/**/*"
  - "docs/inventory-system-architecture.md"
  - "docs/openapi.yaml"
---

# Tích hợp backend

- Giữ OIDC, S3, website nguồn và nhà cung cấp HĐĐT sau adapter phù hợp. Phân biệt kết nối đã triển khai và luồng còn thiết kế.
- Với webhook, chốt xác thực, khóa sự kiện, version, ghi inbox/job bền vững và xử lý gửi lại. Với phát hành HĐĐT timeout, đối soát trạng thái trước retry.
- Dùng fixture local hoặc sandbox của đối tác để kiểm thử. Xác nhận đích, phạm vi dữ liệu và quyền trước khi tạo tác động bên ngoài.
