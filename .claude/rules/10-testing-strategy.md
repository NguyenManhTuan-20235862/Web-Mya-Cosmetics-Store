---
paths:
  - "tests/**/*"
  - "apps/server/src/**/*.ts"
  - "apps/web/src/**/*"
---

# Chiến lược kiểm thử

- Unit test quy tắc thuần. Integration test cho migration, transaction, idempotency, rollback và cạnh tranh dữ liệu. Playwright xác minh thao tác xuyên FE/API cho luồng chính và quyền.
- Mã executable mới cần test liên quan. Dùng fixture rõ ràng và database thử. Khi bỏ một kiểm tra vì môi trường, nêu bằng chứng thay thế và giới hạn.
- Chạy kiểm tra phù hợp với rủi ro thay đổi. Chỉ mở rộng khi có lý do cụ thể hoặc khi CI yêu cầu.
