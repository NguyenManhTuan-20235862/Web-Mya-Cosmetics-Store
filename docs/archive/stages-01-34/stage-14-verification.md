# Chặng 14 · Cột Hình ảnh HH12 · 16/12/2026

**Chủ shop đã nghiệm thu cột Hình ảnh trên bản local ngày 16/12/2026.** HH12 mới hỗ trợ 13/15 cột. Khách đặt và Dự kiến hết hàng vẫn chờ BE-21. Danh sách hàng hóa vẫn 28/44 mục hoàn tất; chưa phát hành.

- Cột mặc định tắt cho tài khoản chưa bật; khi bật dùng cấu hình cột riêng theo tài khoản. Danh mục chỉ lấy ID ảnh đầu của SKU thuộc trang đang xem khi giao diện yêu cầu. Dùng chỉ mục sẵn có trên cặp SKU/vị trí ảnh; không gọi API danh sách ảnh riêng cho từng dòng.
- Tệp ảnh lấy qua endpoint đang bảo vệ bằng phiên đăng nhập. Không lộ khóa lưu trữ, không tải ảnh nháp, ảnh của SKU ngừng kinh doanh vẫn cần quyền tương ứng. Dữ liệu hoặc kho tệp không đổi khi bật/tắt cột.
- SKU có ảnh hiển thị ảnh thu gọn tải lười; SKU không ảnh hoặc ảnh bị lỗi dùng dấu gạch với mô tả riêng cho trình đọc màn hình. Không tự lấy ảnh từ SKU khác trong cùng nhóm. Bảng vẫn cuộn trong phần nội dung trên màn hình hẹp.
- OpenAPI và client đã cập nhật. ESLint, TypeScript, Vite build và `git diff --check` đạt. Vitest unit + tích hợp PostgreSQL **147/147** trên DB tạm với ICU; hồi quy Playwright Hàng hóa **40/40** (gồm **4/4** ca cấu hình cột); E2E **1/1** với UI, API, PostgreSQL thử và kho ảnh tạm mô phỏng giao thức S3: bật cột, xem ảnh đầu, SKU không ảnh và ảnh đổi sau khi sắp xếp lại.
- Không cần migration mới. PostgreSQL và máy chủ thử riêng được tắt sau khi chạy. Không bật lại Store local hoặc Docker dùng chung.
