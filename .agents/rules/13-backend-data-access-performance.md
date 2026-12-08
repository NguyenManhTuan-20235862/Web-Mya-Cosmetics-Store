---
paths:
  - "apps/server/src/**/*.ts"
  - "apps/server/migrations/**/*.ts"
---

# Truy cập dữ liệu và hiệu năng

- Chỉ đọc cột cần thiết. Kiểm tra N+1, scan bảng và các truy vấn theo SKU, trạng thái, thời gian hoặc kho. Dùng phân trang cho danh sách tăng dần theo dữ liệu.
- Xác minh chỉ mục bằng hình dạng truy vấn và dữ liệu thử đại diện. Kiểm tra EXPLAIN trên môi trường thử nếu thay đổi truy vấn quan trọng.
- Giữ transaction ngắn. Thực hiện HTTP, render PDF và tải lên S3 ở ngoài transaction. Hàng đợi dùng claim, lease và retry có giới hạn.
