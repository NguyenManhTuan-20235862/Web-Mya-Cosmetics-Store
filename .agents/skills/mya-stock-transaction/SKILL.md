---
name: mya-stock-transaction
description: "Triển khai hoặc rà soát ghi kho của Mya Store: nhập hàng, trả hàng nhập, kiểm kho, xuất bán, giao hàng, chuyển hoàn, trả hàng bán, tồn đầu kỳ, giá vốn, đơn vị quy đổi, thẻ kho."
---

1. **Đọc:** ADR 0019 (sổ kho), 0010 (giá vốn), 0007 (đơn vị), 0014 (hủy), 0018 (không lùi ngày), và `docs-spec/04-business-rules/inventory-rules.md`, `stocktake-rules.md`.
2. **Code:** mọi biến động đi qua `postStock` trong `apps/server/src/modules/inventory/post.ts`. Xem cách gọi mẫu ở `receiving/receipt-workspace-post.ts`, `stocktake/finalize.ts`, `sales/return-post.ts`, `delivery/workflow.ts`.
3. **Khi nào ghi kho:**

   | Nguồn | Thời điểm | Giá vốn |
   |---|---|---|
   | Nhập hàng | Hoàn thành phiếu | Tính lại bình quân; tồn trước ≤ 0 thì lấy giá nhập |
   | Bán tại quầy | Ghi nhận hóa đơn | Xuất theo giá vốn hiện hành |
   | Giao hàng | Vận đơn "Đã lấy hàng" | Xuất theo giá vốn hiện hành |
   | Chuyển hoàn, trả hàng bán | Xác nhận nhận lại | Nhập theo giá vốn lúc xuất, chỉ hàng còn bán được |
   | Trả hàng nhập | Hoàn thành phiếu | Xuất theo giá vốn hiện hành; tiền NCC hoàn tính riêng |
   | Kiểm kho | Cân bằng | Không đổi giá vốn bình quân |

4. **Quy tắc:**
   - Phiếu đặt và nháp không đổi tồn. Cấm xuất vượt tồn; thiếu một dòng thì từ chối cả phiếu.
   - Tồn âm chỉ có từ chứng từ đầu kỳ.
   - Tồn ghi theo đơn vị cơ bản. Dòng chứng từ lưu đơn vị, hệ số và lượng quy đổi tại thời điểm lập.
   - Kiểm kho so phiên bản của mọi dòng; tồn đã đổi thì yêu cầu kiểm lại.
   - Chứng từ đã ghi kho không hủy, chỉnh bằng chứng từ ngược.
5. **Một transaction** gồm: khóa chứng từ, kiểm trạng thái, sinh mã, ghi kho, phiếu tiền liên quan, audit, sự kiện cho Origin.
6. **Test trên PostgreSQL `_test`:** gửi lặp, hai người xuất cùng lúc, lỗi giữa chừng thì hoàn tác hết, ba ví dụ giá vốn trong ADR 0010. Mẫu ở `tests/integration/receiving.test.ts`.
