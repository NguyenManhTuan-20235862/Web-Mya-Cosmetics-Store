---
paths:
  - "apps/server/migrations/**/*.ts"
  - "apps/server/src/platform/db.ts"
  - "apps/server/src/platform/migrations.ts"
  - "apps/server/src/modules/**/*.ts"
  - "tests/integration/**/*.ts"
---

# Database Kysely và PostgreSQL

- Migration mới đi cùng ngày triển khai trong lịch sử hiện có. Kiểm tra schema, kiểu Kysely, quyền DDL và tương thích API/worker cũ khi rollout. Với dữ liệu đang dùng, cần phương án backfill, kiểm tra và rollback an toàn.
- Số dư và thẻ kho ghi qua inventory trong cùng transaction với chứng từ. Khóa phiếu trước, khóa số dư theo thứ tự SKU/kho ổn định. Retry lệnh hoàn thành không phát sinh biến động lần hai.
- Với cạnh tranh hoặc rollback, kiểm chứng bằng PostgreSQL thật. Dùng skill `mya-stock-transaction` cho luồng kho.
