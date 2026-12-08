---
name: mya-openapi
description: Cập nhật hoặc rà soát Swagger, hợp đồng REST và client TypeScript sinh từ OpenAPI của dự án Mya.
---

1. Đọc `docs/swagger.md` và `docs/openapi.yaml`. Kiểm tra đường dẫn và response thực tế trong `apps/server/src/bootstrap/controller.ts`, validator trong module và caller trong `apps/web`.
2. Xác nhận session, Origin và vai trò, trạng thái lỗi, nullable và trường bắt buộc. Mô tả chính xác dữ liệu PDF dạng nhị phân và chuỗi tiền VND. Giữ endpoint roadmap ở tài liệu kế hoạch đến khi có backend tương ứng.
3. Với thay đổi hợp đồng được phép, cập nhật file OpenAPI rồi chạy `pnpm api:generate`. Kiểm tra diff client và typecheck caller. Với tài liệu hướng dẫn thuần Markdown, giữ spec và client hiện hành khớp nhau.
4. Xem Swagger UI cục bộ bằng config tài liệu trong repo. Giữ Try it out và validator online tắt cho bản tra cứu. Dùng test ứng dụng để xác nhận endpoint có session hoặc thay đổi trạng thái.
