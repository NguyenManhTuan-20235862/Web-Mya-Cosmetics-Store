---
paths:
  - "apps/server/migrations/**/*.ts"
  - "apps/server/src/platform/db.ts"
  - "apps/server/src/modules/**/*.ts"
---

# Database và hiệu năng

## Migration

- Số thứ tự tiếp theo, có `up` và `down`. `down` từ chối chạy khi sẽ làm mất dữ liệu đã phát sinh.
- Cập nhật kiểu Kysely trong `platform/db.ts`. Chạy được trên DB trống lẫn DB có dữ liệu; API bản cũ vẫn đọc được trong lúc chuyển.
- Khi thay một hàm hoặc view có sẵn, chép từ định nghĩa **mới nhất** và tìm test migration cũ đang chạy `down`/`up` trên hàm đó để sửa theo.

## Transaction

- Thứ tự khóa: chứng từ, rồi quỹ, rồi số dư kho theo thứ tự SKU ổn định. Đơn giao: khóa vận đơn trước hóa đơn.
- Đọc điều kiện sau khi đã khóa. Lệnh ghi có `requestId`; gửi lặp cùng nội dung trả kết quả cũ, khác nội dung trả 409.
- Ràng buộc quan trọng đặt ở DB (unique, check, khóa ngoại), không chỉ ở code.

## Truy vấn

- Danh sách: lọc và phân trang **trước**, rồi mới tính tiền, công nợ, dòng hàng cho các dòng của trang. Không gắn lateral join tính tiền vào toàn bộ bảng.
- Tổng của cả bộ lọc tính riêng bằng truy vấn gộp nhóm, chỉ lấy phần cần.
- Danh sách, dòng tổng và file xuất dùng chung điều kiện lọc và phạm vi quyền.
- Đổi truy vấn danh sách, báo cáo hoặc tìm kiếm thì đo trên khoảng 30.000 chứng từ giả, xem `EXPLAIN`, so với `main`. Mốc tham khảo: dưới 0,5 giây.
