# Chặng 36 · Mã vạch, Đơn vị tính và Thuộc tính · 17/12/2026

**Đã kiểm 25/25 tiêu chí Chặng 36 cục bộ.** Chưa phải nghiệm thu chủ shop hoặc phát hành. Đây không phải nghiệm thu của chủ shop, kiểm staging hay quyết định phát hành.

- **SGO011, SGO012:** Trang Thiết lập Hàng hóa không có nút tắt mã vạch; ô Mã vạch trên form tạo không bắt buộc. Qua API, tạo SKU không gửi mã vạch trả 201; các biến thể có thể lưu mã vạch null.
- **SGO013:** Ca tích hợp xác nhận mã trùng bị từ chối với 409 BARCODE_DUPLICATE trong các luồng chỉnh sửa, biến thể, thêm SKU cùng loại và sao chép. Kiểm tra đồng thời chỉ cho một thay đổi cạnh tranh thành công; thao tác bị từ chối không ghi dở.
- **SGO014, SGO015:** Đối chiếu form tạo và code danh mục, không thấy tích hợp gợi ý KiotViet hoặc AI trong luồng mã vạch. Ca Chromium kiểm nhập mã không tự điền tên và không hiện gợi ý KiotViet/AI. Ca giao diện dùng dữ liệu mô phỏng; không kiểm với dịch vụ bên ngoài.

## Kết quả kiểm thử

- Playwright Chromium: **1/1** ca SGO011–015 tại [goods-settings.spec.ts](../../../tests/ui/goods-settings.spec.ts#L123). Vite báo proxy tìm nhà cung cấp chưa có server trong lượt mô phỏng; ca mã vạch vẫn đạt.
- Vitest: **41/41** ca trên **5 bộ** (product-edit, product-variants, related-sku-create, product-copy, catalog-settings-http) với PostgreSQL 18 thử riêng, tên DB hậu tố _test, collation ICU. Lượt ban đầu với locale C đạt 39/41: tìm thương hiệu không dấu và kiểm trùng tên bảng giá tiếng Việt không đạt. Hai ca này đạt lại với ICU mà không sửa mã.
- Máy chủ PostgreSQL thử đã dừng. Không đổi mã ứng dụng, dữ liệu thật hay lịch dự án.

## Đơn vị tính · SGO016–025

- **SGO016–020:** Điều hướng Thiết lập Hàng hóa → Đơn vị tính, form tạo có tên bắt buộc, Bỏ qua và Lưu; không có thiết lập tắt đơn vị. Kiểm giao diện ở 390 px và 1440 px, thao tác bàn phím, chặn tên trùng; backend chuẩn hóa khoảng trắng, hoa/thường và Unicode.
- **SGO021–023:** Bảng hiển thị tên, số SKU sử dụng và thao tác. API trả đúng số SKU; đổi tên giữ ID. API cho xóa đơn vị chưa dùng (204) và từ chối đơn vị đang được SKU hoặc chứng từ thử tham chiếu (409 UNIT_IN_USE), kể cả đơn vị quy đổi đã ngừng dùng.
- **SGO024–025:** Đối chiếu ADR 0007 và API: hệ số theo từng SKU, không phải cấu hình chung. Trong ca nhập 2 hộp × 6, sau đổi tên đơn vị hệ số vẫn là 6, tồn vẫn là 12 và phiếu nhập cũ giữ tên đơn vị, hệ số và số lượng đã chốt.
- **Bằng chứng:** 8/8 ca Chromium trong [units.spec.ts](../../../tests/ui/units.spec.ts) và [goods-settings.spec.ts](../../../tests/ui/goods-settings.spec.ts), với API mô phỏng; có cảnh báo proxy cho một số endpoint không mô phỏng. 25/25 ca Vitest trong [units.test.ts](../../../tests/integration/units.test.ts) và [catalog-settings-http.test.ts](../../../tests/integration/catalog-settings-http.test.ts) với PostgreSQL 18/ICU thử riêng. Máy chủ thử đã dừng.
- Không đổi mã ứng dụng, dữ liệu thật hoặc lịch dự án. Chưa kiểm staging, chưa nghiệm thu toàn chặng; Kết quả nhóm Thuộc tính xem mục dưới.

## Thuộc tính · SGO026–035

**Đã kiểm 10/10 tiêu chí.**

- **SGO026–031:** Đã kiểm điều hướng, quyền truy cập trang, nút tạo, form chỉ nhập tên, tìm không dấu, đổi tên và chặn tên trùng. SKU đơn có thể tồn tại mà không khai báo thuộc tính; thuộc tính dùng khi tạo biến thể.
- **SGO033–035:** Đổi tên danh mục giữ nguyên ID, SKU, barcode, giá bán, tồn và giá trị biến thể. Sau đổi tên và lần xóa bị chặn, danh sách SKU và liên kết biến thể không đổi; không tự tạo, gộp hay xóa SKU. API cho xóa thuộc tính chưa dùng và trả 409 ATTRIBUTE_IN_USE nếu còn được tham chiếu.
- **SGO032:** Khi tạo biến thể hoặc thêm SKU cùng loại, người dùng nhập giá trị như trước. Trong [Sửa hàng hóa](../../../apps/web/src/features/products/ProductEditDialog.tsx), người có quyền sửa hàng đổi giá trị thuộc tính đang có trên đúng SKU. PATCH không thêm/xóa thuộc tính và không tự tạo, gộp hoặc xóa biến thể. Tổ hợp trùng trả 409 VARIANT_DUPLICATE; dữ liệu đã đổi kể từ lúc mở form trả 409 VARIANT_CHANGED. Bản nháp không mất khi bị chặn.
- **Bằng chứng:** 18/18 ca Chromium (attributes, goods-settings, product-variants, product-edit; API mô phỏng, một số endpoint phụ báo proxy) và 24/24 ca Vitest (attributes, product-variants, product-edit và related-sku-create) trên PostgreSQL 18/ICU thử riêng. Máy chủ thử đã dừng. Đây là lượt kiểm trước khi bổ sung SGO032.

### Kiểm riêng SGO032

- Chromium: 12/12 ca (product-edit, product-variants, attributes; API mô phỏng). Ca mới kiểm dữ liệu gửi chỉ gồm giá trị thay đổi, giữ bản nháp khi trùng, lưu lại rồi hiển thị giá trị mới.
- Vitest: 46/46 ca trên 6 bộ với PostgreSQL 18/ICU thử tách riêng. Ca HTTP kiểm quyền sửa, 409 khi trùng hoặc bản gốc đã đổi, rồi đọc lại đúng SKU và đúng thuộc tính trong catalog. Ca PostgreSQL kiểm đổi thành công vẫn giữ ID, mã SKU, barcode, giá, số dư, thẻ kho, chứng từ và PDF snapshot; SKU cùng nhóm không đổi. Máy chủ thử đã dừng.
- Sinh lại API client từ OpenAPI; typecheck server/web/client, ESLint các mã đã sửa và git diff --check đạt. Không cần migration. Không đụng DB thật, staging, Origin hoặc phát hành.
