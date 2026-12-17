---
paths:
  - "apps/server/src/**/*.ts"
---

# Backend NestJS và Fastify

- Controller nhận HTTP, kiểm tra quyền, kiểm tra Origin cho lệnh ghi từ trình duyệt, validate input và gọi nghiệp vụ. Đặt giao dịch và quy tắc trạng thái trong use case/module sở hữu.
- Ưu tiên NestJS/Fastify, Kysely và Zod đang có. Giữ lỗi nghiệp vụ theo `Problem` và response `application/problem+json`. Trạng thái không cho phép trả 409, thiếu quyền trả 403.
- Khi đổi route hoặc shape response, kiểm tra caller FE và rule 11.
- Tiền và số:
  - Thành tiền VND là số nguyên, kiểu `numeric(18,0)` hoặc chuỗi VND trong API, làm tròn half-up từng dòng (IMP2-D15).
  - Đơn giá và giá vốn là `numeric(18,6)` (ADR 0010).
  - Số lượng và hệ số quy đổi là số nguyên (ADR 0007).
  - Không dùng float.
- Mã chứng từ sinh qua bộ đếm dùng chung trong cùng transaction lưu, không dùng sequence (ADR 0009). Lệnh ghi tiền hoặc kho nhận idempotency key.
