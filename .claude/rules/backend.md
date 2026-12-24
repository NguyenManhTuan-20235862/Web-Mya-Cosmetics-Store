---
paths:
  - "apps/server/src/**/*.ts"
---

# Backend

## Controller và lỗi

- Controller chỉ xử lý HTTP: kiểm Origin cho lệnh ghi, kiểm phiên và quyền, **rồi mới** đọc body, sau đó gọi module. Người thiếu quyền phải nhận 403, không nhận 422.
- Lỗi nghiệp vụ dùng `Problem` (`application/problem+json`). 401 chưa đăng nhập, 403 thiếu quyền, 404 không có hoặc ngoài phạm vi xem, 409 sai trạng thái hay xung đột, 422 dữ liệu sai. Câu báo lỗi nêu đúng lý do, không dùng một câu cho nhiều nguyên nhân.
- Thêm controller thì khai báo trong `bootstrap/controller.ts` và nhóm module trong `bootstrap/module-guard.ts`.

## Số và mã

- Tiền VND là số nguyên `numeric(18,0)`, đi qua API dưới dạng chuỗi; tính bằng `bigint` hoặc trong SQL, không dùng float. Làm tròn half-up từng dòng.
- Đơn giá nhập và giá vốn `numeric(18,6)` (ADR 0010). Số lượng và hệ số quy đổi là số nguyên (ADR 0007).
- Mã chứng từ lấy từ `nextDocumentCode` trong cùng transaction (ADR 0009). Ngày chứng từ là lúc ghi nhận theo giờ Việt Nam, không lùi ngày.

## Ranh giới module

- Module sở hữu dữ liệu và quy tắc của mình. Cần ghi cùng lúc thì truyền transaction đang mở cho nhau.
- Chỉ `inventory` ghi `stock_movements`, `stock_balances` và giá vốn. Nơi khác gọi `postStock`.
- Phiếu thu/chi thuộc `cashbook`. Code mới gọi hàm của `cashbook` (`lockCashFunds`, `assertCanSpend`, `writeCashEntry`). Một số luồng cũ trong `delivery`, `parties`, `receiving` tự chèn `cashbook_cash_entries`; khi sửa các luồng đó phải giữ khóa quỹ và kiểm số dư, không thêm nơi mới.
- `reports` và `dashboard` chỉ đọc. `origin-integration` tạo và hủy phiếu đặt từ đơn web, không ghi tồn hay tiền. Đổi cấu trúc phiếu đặt thì sửa cả `origin-integration/orders.ts`.
- `platform/` là phần dùng chung, không chứa nghiệp vụ; hiện chỉ job PDF và in gọi sang `modules/`, không thêm phụ thuộc ngược khác. API và worker có điểm khởi động riêng.

## Log và audit

- Thao tác nghiệp vụ quan trọng ghi `audit_logs`: ai, chứng từ nào, trước và sau. Che SĐT, địa chỉ, ghi chú, tên người nhận khi hiển thị nhật ký.
- Log dùng mã tác vụ, request ID, mã chứng từ. Không log cookie, header xác thực, token, dữ liệu cá nhân, URL có chữ ký.
- Gọi HTTP, tạo PDF, tải S3 nằm ngoài transaction. Job có claim, lease, số lần thử giới hạn và trạng thái lỗi đọc được.
