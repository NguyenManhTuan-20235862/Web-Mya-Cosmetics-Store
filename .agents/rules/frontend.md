---
paths:
  - "apps/web/src/**/*"
---

# Frontend

- Đọc [design system](../../docs/frontend-design-system.md) trước khi dựng hoặc sửa màn. Màu chính xanh dương, bảng gọn, menu ngang trên header, POS toàn màn hình.
- Dùng lại khung `styles/work-page.css` (`.work-page`, `.work-bar`, `.work-filter`, `.work-table`, `.work-detail`) và token trong `styles/tokens.css`. Không ghi mã màu trực tiếp. Đổi token thì sửa cả tài liệu và kiểm các màn đang dùng.
- Dữ liệu lấy bằng TanStack Query qua `@mya/api-client`. Form viết theo cách các form cùng nhóm màn đang dùng (state React, kiểm lỗi cạnh trường). Bộ lọc cần chia sẻ hoặc quay lại thì để trên URL.
- Ghi thành công thì làm mới cache liên quan. Ghi lỗi thì giữ dữ liệu đã nhập. Đang gửi thì chặn gửi lặp; gửi lại sau lỗi mạng dùng cùng `requestId`.
- Mỗi màn xử lý đủ: đang tải, rỗng, lỗi, thiếu quyền, dữ liệu dài. `null` nghĩa là chưa biết, hiện "—" hoặc cảnh báo, không hiện 0.
- Ẩn cột, bộ lọc và nút người dùng không có quyền. Route và menu khai báo trong `app/routes.tsx`.
- Kiểm ở 390, 768 và 1440 px: cuộn bảng, thứ tự Tab, focus, Escape đóng đúng một hộp thoại, nhãn cho trình đọc màn hình, tương phản.
- Sửa màn thật thì không cần sửa component `*Preview`, trừ khi được yêu cầu.
