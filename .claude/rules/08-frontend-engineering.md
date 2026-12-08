---
paths:
  - "apps/web/src/**/*"
  - "packages/api-client/src/**/*"
---

# Kỹ thuật frontend

- Dùng React/Vite, React Router và TanStack Query đang có. FE gọi API qua `@mya/api-client`. Khi API thiếu, nêu dữ liệu hay thao tác còn thiếu trong phần bàn giao.
- Đồng bộ bộ lọc cần chia sẻ với URL. Giữ dữ liệu nháp khi request lỗi, quản lý trạng thái đang lưu và làm mới cache bị ảnh hưởng sau khi ghi thành công.
- Kiểm trạng thái tải, rỗng, lỗi, thiếu quyền và kết quả ghi thực tế. Khi đổi hợp đồng, dùng rule 11.
