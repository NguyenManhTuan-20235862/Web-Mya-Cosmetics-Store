---
name: mya-stock-transaction
description: Triển khai hoặc rà soát transaction kho của Mya (nhập, trả hàng nhập, kiểm kho, xuất bán, chuyển hoàn, trả hàng bán, tồn đầu kỳ), giá vốn bình quân, đơn vị quy đổi và thẻ kho.
---

1. Đọc ADR 0003, 0005, 0007, 0009, 0010, 0014, 0018 (không lùi ngày chứng từ) và `docs-spec/04-business-rules/inventory-rules.md`, `stocktake-rules.md`. Xem migration hiện tại, `apps/server/src/modules/inventory/receive.ts` và `apps/server/src/modules/receiving/receipts.ts`. Trong `docs/inventory-system-architecture.md`, chỉ dùng phần khóa và transaction; mô hình giữ hàng `reserved` ở đó đã bị thay thế.
2. Quy tắc nghiệp vụ đã chốt:
   - **Không giữ hàng:** phiếu đặt không đổi tồn.
   - **Xuất bán:** cấm xuất vượt tồn (SFB-01). Hóa đơn giao hàng xuất kho một lần tại "Đã lấy hàng". Bán tại quầy xuất ngay khi ghi nhận.
   - **Tồn âm:** chỉ chứng từ tồn đầu kỳ được tạo; SKU có tồn ≤ 0 không xuất được.
   - **Đơn vị:** tồn ghi theo đơn vị cơ bản, số nguyên. Dòng chứng từ lưu `unit_id`, `unit_factor` snapshot và lượng quy đổi.
   - **Giá vốn** (ADR 0010):
     - Nhập khi tồn trước > 0: tính WAC.
     - Nhập khi tồn trước ≤ 0: giá vốn = giá nhập.
     - Xuất và kiểm kho tăng: không đổi giá vốn.
     - Trả hàng bán và chuyển hoàn: nhập theo giá vốn lúc xuất.
     - Kiểu dữ liệu `numeric(18,6)`.
     - Biến động lưu `unit_cost` và `avg_cost_after`.
   - **Chứng từ đã hoàn thành có tác động kho không hủy:** sửa bằng chứng từ ngược (ADR 0014).
3. Tách nháp khỏi bút toán kho. Khi hoàn thành, dùng một transaction cho kiểm trạng thái, sinh mã (bộ đếm, ADR 0009), cập nhật số dư, giá vốn, thẻ kho, audit, phiếu tiền liên quan và outbox cho Origin. Khóa phiếu trước, sau đó khóa số dư theo thứ tự SKU ổn định.
4. Gọi lại cùng phiếu hoặc cùng idempotency key phải trả kết quả đã ghi. Giữ ràng buộc ở DB, không dựa vào việc vô hiệu nút trên UI. Bất kỳ bước nào lỗi thì tồn, giá vốn và trạng thái chứng từ phải nhất quán sau rollback.
5. Dùng PostgreSQL thử riêng (`_test`) để chứng minh tranh chấp, retry, rollback và ba ví dụ giá vốn trong ADR 0010. Kịch bản gốc ở `tests/integration/receiving.test.ts`.
