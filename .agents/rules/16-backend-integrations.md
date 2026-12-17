---
paths:
  - "apps/server/src/**/*"
  - "docs/inventory-system-architecture.md"
  - "docs/openapi.yaml"
---

# Tích hợp backend

- Giữ OIDC, S3 và website Origin sau adapter phù hợp. Phân biệt kết nối đã triển khai và luồng còn thiết kế. Không có HĐĐT, không tích hợp hãng giao hàng (INV2-D34).
- Tích hợp Origin theo ADR 0002, 0005, 0016; dùng skill `mya-origin-integration`:
  - Store là nguồn catalog, giá, tồn. Origin đọc qua API máy–máy.
  - Thay đổi phát qua outbox. Origin phản ánh trong ≤1 phút; đối soát mỗi đêm.
  - Đơn web vào Store thành Phiếu đặt, idempotent theo Mã đơn web.
- Mọi nhận/gửi ngoài có xác thực, khóa sự kiện hoặc idempotency key, version, ghi bền vững trước khi xử lý và xử lý gửi lại.
- Dùng fixture local hoặc sandbox để kiểm thử. Xác nhận đích, phạm vi dữ liệu và quyền trước khi tạo tác động bên ngoài.
