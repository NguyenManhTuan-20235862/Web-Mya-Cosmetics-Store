# ADR 0003 · Store chưa quản lý lô và hạn sử dụng

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-02 trong lịch dự án), người quyết định: chủ dự án.

**Hiệu lực** · Áp dụng cho phạm vi 5 tuần và bản go-live. Mở lại khi có đặc tả SGO-P10.

## Bối cảnh

- Đặc tả Thiết lập Hàng hóa để lô/HSD ở trạng thái Pending, chưa cho bật (SGO-D075, SGO-P10). Nếu làm, lô/HSD sẽ ảnh hưởng tới Nhập, Trả nhập, Hóa đơn, Trả bán, Kiểm kho, Báo cáo và Thẻ kho (SGO-DEP-05).
- Tài khoản KiotViet dùng làm tham chiếu đang tắt quản lý lô/HSD ([kiotviet-inventory-spec.md](../kiotviet-inventory-spec.md)).
- Origin hiện bắt buộc HSD cho mọi lô. Origin loại lô hết hạn khỏi tồn hiển thị trên web (`InventoryAlerts::available`), khỏi bước kiểm tra tồn khi đặt hàng và khỏi bước trừ kho FEFO khi xác nhận đơn. Origin cũng cảnh báo lô sắp hết hạn trước 30 ngày.
- Theo [ADR 0002](0002-store-source-of-truth.md), từ ngày cutover 17/01/2027 tồn kho do Store quản lý.

## Quyết định

- Store chỉ quản lý tồn theo SKU. Sổ kho, chứng từ, kiểm kho, thẻ kho và báo cáo không có số lô hay HSD.
- SGO-D075 giữ nguyên trạng thái: lô/HSD là Pending và không được bật. SGO-P10 vẫn là Pending.
- Lúc cutover, chỉ chuyển tổng tồn theo SKU từ Origin sang Store, không chuyển thông tin lô.

## Hệ quả

- **Thiết kế sổ kho (ARC-01, DB-01):** tồn và biến động theo SKU, không có cột lô.
- **Website sau cutover:**
  - Tồn khả dụng trên web là tồn SKU của Store.
  - Web không còn tự loại hàng hết hạn và không còn cảnh báo lô sắp hết hạn.
  - Chủ shop phải tự theo dõi HSD bên ngoài hệ thống. Khi có hàng hết hạn, chủ shop loại khỏi tồn bằng phiếu Kiểm kho, vì Store không có phiếu xuất hủy (DEC-GOODS-006).
- **Rủi ro được chấp nhận:** từ ngày cutover, hệ thống không còn chặn việc bán mỹ phẩm hết hạn, trên web cũng như tại quầy.
- **Còn mở cho kế hoạch chuyển dữ liệu (PM-19):** lô đã hết hạn tại thời điểm cutover có được tính vào tồn chuyển sang Store hay không.
- **Khi mở lại lô/HSD:** cần viết đặc tả SGO-P10, sau đó migrate sổ kho để thêm lô. Tồn đầu kỳ theo lô lúc đó phải lấy bằng kiểm kê thực tế, vì Store không lưu lô từ trước.
