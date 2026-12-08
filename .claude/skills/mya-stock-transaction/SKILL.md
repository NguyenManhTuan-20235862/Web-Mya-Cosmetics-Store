---
name: mya-stock-transaction
description: Triển khai hoặc rà soát transaction nhập kho, kiểm kho, giữ hàng, xuất kho, hoàn/hủy và thẻ kho của Mya.
---

1. Đọc mục 5 trong `docs/inventory-system-architecture.md`, migration hiện tại và `apps/server/src/modules/inventory/receive.ts`. Đối chiếu `apps/server/src/modules/receiving/receipts.ts` để biết cách lệnh hiện tại khóa phiếu và ghi tồn.
2. Tách nháp khỏi bút toán kho. Khi hoàn thành, dùng cùng một transaction cho kiểm trạng thái, cập nhật số dư, thẻ kho, audit và enqueue job cần thiết. Khóa phiếu trước, sau đó khóa số dư theo thứ tự SKU ổn định.
3. Gọi lại cùng phiếu phải trả kết quả đã ghi. Giữ ràng buộc ở DB, không dựa vào việc vô hiệu nút trên UI. Nếu bất kỳ bước nào trong transaction lỗi, tồn và trạng thái chứng từ phải nhất quán sau rollback.
4. Khi làm kiểm kho hoặc đơn hàng, kiểm tra tồn khả dụng, xung đột snapshot và giới hạn tồn đã giữ theo kiến trúc. Dùng test PostgreSQL riêng để chứng minh tranh chấp, retry và rollback. Các kịch bản gốc ở `tests/integration/receiving.test.ts`.
