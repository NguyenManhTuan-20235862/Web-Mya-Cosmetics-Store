---
paths:
  - "docs/**/*"
  - "apps/server/src/bootstrap/controller.ts"
  - "apps/server/src/modules/**/*.ts"
  - "packages/api-client/src/**/*"
  - "README.md"
---

# Tài liệu và OpenAPI

- Hợp đồng chính là `docs/openapi.yaml`. Đối chiếu phương thức, đường dẫn, quyền, Origin, validator, status và shape response với mã nguồn.
- Khi hợp đồng đổi, chạy `pnpm api:generate`, xem diff client và typecheck caller. File generated do công cụ sinh. Swagger tra cứu local ở `docs/swagger.md`.
- Tài liệu và chuỗi giao diện mặc định tiếng Việt. Giữ tên API, code symbol và thuật ngữ gốc bằng tiếng Anh. Chỉ thêm bản dịch khi có yêu cầu hoặc nhóm người đọc cần.
