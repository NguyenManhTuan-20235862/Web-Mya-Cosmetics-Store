---
paths:
  - ".github/workflows/**/*"
  - "package.json"
  - "pnpm-workspace.yaml"
  - "pnpm-lock.yaml"
  - "infra/**/*"
---

# CI và cổng chất lượng

- Đọc `.github/workflows/ci.yml` để xác nhận cổng hiện tại: sinh client, lint, typecheck, unit, build, audit, migration, integration, E2E và build image.
- Khi đổi script, dependency hoặc image, rà lockfile, quyền workflow, biến môi trường, thứ tự migration và khả năng rollback. Kiểm tra script trước khi chạy cài đặt hoặc tác vụ có mạng.
- Báo riêng kết quả chạy local và kết quả đã quan sát trên CI. Giữ bước kiểm chất lượng khi đổi công cụ hoặc cấu hình.
