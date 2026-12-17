# ADR 0007 · Đơn vị quy đổi

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-08 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

Một số điểm về đơn vị đã chốt từ trước (DEC-60/61, PRD-BR-31–35, SGO-D024):

- Lốc/thùng là đơn vị quy đổi của cùng một SKU và không có tồn riêng.
- Hệ số quy đổi > 0 và quy thẳng về đơn vị cơ bản.
- Giá gợi ý = giá cơ bản × hệ số, và người dùng sửa được.

PRD-DEP-02/14 vẫn còn mở các điểm sau: độ chính xác số lượng, mã/barcode theo đơn vị, phạm vi chứng từ dùng đơn vị quy đổi, và cách bảo toàn hệ số lịch sử. Code hiện tại lưu tồn và số lượng bằng `integer`.

## Quyết định

1. **Chỉ dùng số nguyên.** Hệ số quy đổi là số nguyên ≥ 2; đơn vị cơ bản có hệ số 1. Số lượng trên mọi chứng từ là số nguyên dương. Không bán theo ml/gram.
2. **Đơn vị quy đổi không có mã hàng hay barcode riêng.** Người dùng tìm SKU bằng mã, barcode hoặc tên, rồi chọn đơn vị trên dòng chứng từ. Vì vậy quét barcode chỉ ra đơn vị cơ bản. Quyết định này đóng điểm "mã/barcode đơn vị cần quy tắc riêng" của DEC-60.
3. **Phạm vi dùng.**
   - Chọn được đơn vị quy đổi: Nhập hàng, Trả hàng nhập, Đặt hàng, Hóa đơn/POS, Trả hàng bán.
   - Luôn theo đơn vị cơ bản: Kiểm kho, thẻ kho, tồn, giá vốn và báo cáo.
   - Website (Origin) chỉ bán theo đơn vị cơ bản.
4. **Khóa hệ số sau giao dịch đầu tiên.** Khi cần hệ số khác, ngừng dùng đơn vị cũ và tạo đơn vị mới, ví dụ "Thùng 30". Mỗi dòng chứng từ lưu snapshot gồm đơn vị, hệ số và số lượng quy về đơn vị cơ bản. Đổi tên đơn vị không làm đổi snapshot (SGO-D025).

## Hệ quả

- Dòng chứng từ lưu `unit_id`, `unit_factor` và `quantity`; số lượng đơn vị cơ bản = `quantity × unit_factor`. Sổ kho chỉ ghi theo đơn vị cơ bản.
- Bảng `product_units` không có cột mã hay barcode. Constraint `factor >= 2` áp cho đơn vị quy đổi.
- Đơn vị bị ngừng dùng không xuất hiện khi lập chứng từ mới, nhưng chứng từ cũ vẫn hiển thị đúng.
- Muốn bỏ ràng buộc số nguyên sau này thì phải đổi kiểu cột tồn và chốt cách làm tròn (G08).
