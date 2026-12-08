---
paths:
  - "apps/server/src/**/*.ts"
---

# Backend NestJS và Fastify

- Controller nhận HTTP, kiểm tra quyền, kiểm tra Origin cho lệnh ghi từ trình duyệt, validate input và gọi nghiệp vụ. Đặt giao dịch và quy tắc trạng thái trong use case/module sở hữu.
- Ưu tiên NestJS/Fastify, Kysely và Zod đang có. Giữ lỗi nghiệp vụ theo `Problem` và response `application/problem+json`.
- Khi đổi route hoặc shape response, kiểm tra caller FE và rule 11. Với tiền, giữ chuỗi VND hoặc phép tính số nguyên chính xác theo hợp đồng hiện hành.
