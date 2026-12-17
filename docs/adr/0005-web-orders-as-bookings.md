# ADR 0005 · Đơn website vào Store thành Phiếu đặt hàng

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-04 trong lịch dự án), người quyết định: chủ dự án.

**Hiệu lực** · Áp dụng cho thiết kế chứng từ bán (ARC-05), tích hợp (ARC-07, INT-02, INT-03) và phía Origin (ORG-03, ORG-04). Bắt đầu vận hành từ ngày cutover 17/01/2027 ([ADR 0002](0002-store-source-of-truth.md)).

## Bối cảnh

- **Origin hiện tại:**
  - Khách đặt hàng trên web thì Origin tạo đơn trạng thái `new`, chỉ kiểm tra tồn mà không trừ kho (`app/Services/PublicCheckout.php`).
  - Admin xử lý đơn trên Filament theo thứ tự `new` → `confirmed` → `packing` → `shipping` → `delivered`, có thể chuyển sang `cancelled` hoặc `returned`. Kho bị trừ ở bước `confirmed` (`app/Services/OrderStatusService.php`).
  - Đơn có người nhận, số điện thoại, địa chỉ, coupon, điểm, phí giao hàng (chủ shop chốt trước khi xác nhận). Đơn chưa có phương thức thanh toán online.
- **Đặc tả Store:**
  - Phiếu đặt không giữ và không trừ tồn, được đặt vượt tồn. Hệ thống cấm bán hoặc xuất vượt tồn (SFB-01).
  - Xử lý đơn mở hóa đơn từ phiếu đặt, tạm thời chuyển toàn bộ phần chưa xử lý (BOOK-003, BOOK-D110).
  - Kho bị trừ khi vận đơn chuyển sang Đã lấy hàng (DEL-D54).
  - Hệ thống bỏ Kênh bán (SFB-08).
  - Số điện thoại khách không bắt buộc duy nhất, trùng thì cảnh báo và không tự gộp (BR-CUS-002).

## Quyết định

1. **Đơn web thành Phiếu đặt hàng (Phiếu tạm) trong Store, xử lý hoàn toàn trong Store.**
   - Nhân viên xử lý theo luồng: Xử lý đơn → Tạo hóa đơn giao hàng → Vận đơn → Đã lấy hàng (trừ kho).
   - Origin chỉ hiển thị trạng thái nhận từ Store. Các màn quản lý đơn trên Filament chuyển sang chỉ đọc từ ngày cutover.
2. **Phiếu lưu "Mã đơn web" (mã đơn Origin) làm tham chiếu ngoài.**
   - Mã này tìm được, hiện trong chi tiết phiếu, dùng để đối soát và chống tạo phiếu trùng.
   - Không có trường Kênh bán, không có bộ lọc hay báo cáo theo kênh (SFB-08 giữ nguyên).
3. **Khách hàng ghép theo số điện thoại người nhận.**
   - Có đúng một khách Store cùng số: gắn vào khách đó.
   - Chưa có khách nào: tự tạo khách mới.
   - Nhiều khách trùng số: để Khách lẻ kèm cảnh báo, nhân viên chọn khách khi xử lý.
   - Địa chỉ giao luôn lưu snapshot trên phiếu.
4. **Không giữ hàng.**
   - Website chặn đặt nếu tồn khả dụng trong Store không đủ tại lúc đặt.
   - Phiếu đặt không giữ tồn. Nếu đến lúc tạo hóa đơn mà thiếu hàng, nhân viên liên hệ khách để đổi, bớt hoặc hủy.
   - Không cần override SFB-01.

## Hệ quả

- **Phía Store:**
  - INT-02: API nhận đơn tạo Phiếu đặt hàng có idempotency theo Mã đơn web, ghép khách theo số điện thoại và kiểm tra tồn tại thời điểm nhận.
  - INT-03: phát sự kiện trạng thái phiếu đặt, hóa đơn, vận đơn để Origin cập nhật cho khách.
  - DB-09: thêm cột Mã đơn web (unique khi có giá trị) trên phiếu đặt.
- **Phía Origin:**
  - ORG-03: checkout gửi đơn sang Store.
  - ORG-04: chuyển các màn kho và màn xử lý đơn trên Filament sang chỉ đọc. Trạng thái đơn hiển thị cho khách lấy từ Store.
- **Rủi ro được chấp nhận:** hai khách có thể cùng đặt món hàng cuối cùng. Người thứ hai sẽ được nhân viên liên hệ khi tạo hóa đơn.
- **Còn mở, chốt ở PM-14, PM-18 và ARC-07:**
  - Phí giao hàng: ai chốt và chốt ở bước nào trong Store.
  - Coupon và điểm đã dùng của Origin: ghi vào phiếu thế nào (giảm giá phiếu hay khoản khác).
  - Thu tiền và COD (SFB-03, SFB-04).
  - Ánh xạ trạng thái Store sang trạng thái Origin.
  - Khách hủy đơn trên web khi phiếu đã có hóa đơn (SFB-05).
  - Đơn bị trả về: chuyển thành Trả hàng bán.
