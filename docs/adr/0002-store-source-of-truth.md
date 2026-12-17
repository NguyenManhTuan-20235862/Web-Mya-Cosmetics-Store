# ADR 0002 · Store là nguồn dữ liệu gốc cho hàng hóa, giá và tồn kho

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-01 trong lịch dự án), người quyết định: chủ dự án.

**Hiệu lực** · Áp dụng ngay cho thiết kế và phát triển của Store và Origin. Origin ngừng ghi các dữ liệu thuộc Store từ ngày cutover **17/01/2027** (ngày 35 của lịch).

## Bối cảnh

- Store có danh mục hàng hóa (Product, SKU, đơn vị, biến thể), Thiết lập giá với Bảng giá chung và sổ kho. Tài liệu kiến trúc ghi kho là nơi quyết định tồn khả dụng, còn website nguồn là nơi tạo đơn ngoài ([inventory-system-architecture.md](../inventory-system-architecture.md), mục 6).
- Origin (Laravel/Filament + storefront Next.js) cũng tự tạo sản phẩm, biến thể, giá bán, giá vốn (`products`, `product_variants`) và quản lý kho theo lô/HSD (`inventory_batches`, `inventory_movements`):
  - Khi khách đặt hàng trên web, Origin kiểm tra tồn theo lô còn hạn nhưng chưa trừ kho (`app/Services/PublicCheckout.php`, `quoteData`).
  - Khi admin xác nhận đơn, Origin phân bổ lô theo FEFO và trừ kho (`app/Services/OrderStatusService.php`, `allocate`). Khi hủy hoặc trả hàng, Origin nhập lại kho (`restore`).
- Nếu cả hai hệ thống cùng ghi tồn và giá, số liệu sẽ lệch và có thể bán vượt tồn, trái SFB-01.

## Quyết định

| Dữ liệu | Nguồn gốc | Bên còn lại |
|---|---|---|
| Hàng hóa: Product, SKU, mã hàng, barcode, đơn vị và quy đổi, biến thể, nhóm hàng, thương hiệu, trạng thái kinh doanh | **Store**, nơi duy nhất được tạo và sửa | Origin giữ bản sao nhận qua API, không sửa được các trường này |
| Giá bán | **Store**, Bảng giá chung | Origin hiển thị đúng giá này trên website |
| Giá gạch (`compare_price`), coupon, tích điểm | **Origin**, xem là nội dung khuyến mãi của website | Store không quản lý |
| Tồn kho, chứng từ kho, giá vốn | **Store** | Origin chỉ đọc tồn khả dụng. Kho lô/HSD trên Filament ngừng ghi từ ngày cutover |
| Nội dung web: mô tả, cách dùng, thành phần, số công bố mỹ phẩm, ảnh web, slug/SEO, sản phẩm nổi bật, banner, đánh giá | **Origin**, gắn vào SKU nhận từ Store | Store không cần các trường này |

Ngoài phạm vi quyết định này:

- **Đơn website:** khách hàng web, cách đơn web đi vào Store và mốc trừ kho thuộc PM-04.
- **Lô/HSD:** việc Store có quản lý lô/HSD hay không thuộc PM-02.
- **Đồng bộ:** cơ chế đồng bộ, xác thực máy–máy, idempotency và tần suất thuộc PM-18 và ARC-07.

## Hệ quả

- **Phía Store:**
  - Cần API cho Origin đọc danh mục, giá, tồn khả dụng (INT-01) và phát sự kiện khi tồn hoặc giá thay đổi (INT-03).
  - Cần bảng ánh xạ ID giữa hai bên (DB-13).
  - Không có luồng nào từ Origin ghi vào danh mục, giá hay tồn của Store, ngoài đợt chuyển dữ liệu khi cutover.
- **Phía Origin (ORG-01 → ORG-05):**
  - Các trường gốc của sản phẩm, biến thể, nhóm hàng, thương hiệu trên Filament chuyển sang chỉ đọc. Màn kho lô/HSD và lịch sử kho chuyển sang chỉ đọc.
  - Bước kiểm tra tồn khi đặt hàng chuyển sang dùng tồn khả dụng từ Store.
  - Sau cutover, xác nhận đơn không còn trừ kho của Origin. Cách đơn web trừ kho bên Store làm theo PM-04.
- **Dữ liệu hiện có ở Origin:** sản phẩm, biến thể, giá, lô và tồn được chuyển vào Store qua DATA-01 → DATA-04 theo kế hoạch PM-19. Số liệu chưa được kiểm kê.
- **Lô/HSD:** Origin hiện loại lô hết hạn khi phân bổ hàng. PM-02 đã chốt ngày 11/12/2026 là Store chưa quản lý lô/HSD, nên website sẽ mất bước chặn này từ ngày cutover. Xem [ADR 0003](0003-no-lot-expiry-tracking.md).
- **Trước ngày cutover:** hai hệ thống vẫn chạy độc lập như hiện tại.
