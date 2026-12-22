# Chặng 13 · Bảng giá phụ HH21 · 16/12/2026

**Chủ shop đã nghiệm thu HH21 (ảnh và bảng giá phụ) trên Store local ngày 16/12/2026. Chưa deploy.**

- Admin tạo bảng phụ ở **Hàng hóa → Thiết lập giá**. Chỉ bảng đang áp dụng và còn hiệu lực được chọn. Giá riêng lưu theo bảng × SKU × đơn vị đang dùng và được bán trực tiếp. Tạo hàng đơn, tạo biến thể, thêm SKU cùng loại và sửa SKU đều dùng hợp đồng này; thao tác sao chép không tự chép giá phụ.
- Ô trống không ghi hoặc xóa giá riêng; nhập 0 lưu giá 0. **Xong** giữ nháp, lưu hàng hóa mới ghi. API kiểm quyền xem/sửa giá, Origin và giá đã đọc; nếu hai lần sửa cạnh tranh hoặc một mục không hợp lệ thì không lưu một phần.
- Không đổi giá chung, giá website, tồn, giá vốn hay chứng từ. Không triển khai công thức, xóa giá theo bảng, POS hoặc toàn bộ màn quản trị theo SCR-PRICE-001.
- OpenAPI sinh lại thành công; ESLint, TypeScript, Vite build và `git diff --check` đạt. Dùng các gói Node có sẵn vì máy không có pnpm.
- Vitest unit + PostgreSQL integration: **146/146** trên DB thử mới. Playwright E2E: **1/1** qua UI + API + PostgreSQL thử; kiểm nút Xong, ô trống, giá 0 và giá chung không đổi. UI hồi quy: **85/86**; ca Sổ quỹ mẫu không thấy phiếu ngân hàng PT000031, không sửa phần ngoài HH21.
- Migration 017 chạy lên/xuống/lên trên DB dùng một lần. Từ chối rollback nếu đã có bảng giá để bảo toàn dữ liệu. Bản thử tại http://localhost:5173 đã cập nhật DB review riêng; health 200, bảng giá yêu cầu đăng nhập (401 khi không có phiên). Đã dừng Store và xóa container lưu trữ thử theo yêu cầu, giữ nguyên volume dữ liệu và PostgreSQL/Keycloak dùng chung.
- Sau khi có người dùng nhập giá, nếu cần quay lui ứng dụng, giữ nguyên bảng mới và sao lưu/đối chiếu dữ liệu trước mọi phương án rollback schema. Không đổi DB dữ liệu thật.

## Đối chiếu nghiệm thu BE-05 và FE-03 · 16/12/2026

Giữ cả hai việc **Đang làm**. Các HH đã nghiệm thu local giữ nguyên. Bảng dưới đối chiếu [tiêu chí của màn Hàng hóa](../../../docs-spec/02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) với báo cáo và mã kiểm thử hiện có. Các ca còn thiếu bằng chứng chưa được tính đạt.

| Việc | PRD-AC | Đã kiểm chứng và phần cần kiểm thêm |
|---|---|---|
| BE-05 | 04 | [Lọc nhiều tiêu chí](../../../tests/integration/catalog-master-data.test.ts#L96) và [kiểm bộ lọc](../../../tests/integration/product-catalog.test.ts#L129) đã kiểm kết hợp trên cùng SKU. Giữ quy tắc OR trong một nhóm và AND giữa các nhóm. |
| BE-05 | 31 | [Chặng 9](stage-9-verification.md) và [ca lưu danh mục](../../../tests/integration/catalog-settings-http.test.ts#L189) kiểm liên kết và hoàn tác. Cần đối chiếu một SKU có đồng thời hai NCC và hai vị trí trong cây hai cấp, tổng tồn không nhân đôi. |
| Cả hai | 32 | [Ảnh quá 2 MiB](../../../tests/integration/catalog-settings-http.test.ts#L261) bị từ chối. [Chặng 10](stage-10-verification.md) kiểm luồng ảnh. Cần gom bằng chứng trên form cho ảnh thứ 5 và 6, giá 0 và âm, định mức âm, min lớn hơn max và min bằng max. |
| BE-05 | 41 | [Chặng 12](stage-12-verification.md) và [ca cập nhật nhóm](../../../tests/integration/catalog-settings-http.test.ts#L359) kiểm trường được phép, xung đột và giữ giá riêng. Đạt trên bản thử. HH25 vẫn tắt trên production. |
| FE-03 | 18 | [Chặng 11](stage-11-verification.md) có đơn vị quy đổi. Cần ghi nhận cảnh báo thiếu đơn vị cơ bản ở form tạo. |
| FE-03 | 20 | HH25 dùng bước xem trước và xác nhận. Cần kiểm nội dung hướng dẫn trường dùng chung, trường riêng và đối chiếu với yêu cầu tooltip. |
| FE-03 | 21 | [Form tạo nhanh](../../../apps/web/src/features/products/ProductInfoFields.tsx#L98) có nhóm cha. Cần kiểm mở, đóng, để trống và trùng tên cho cả nhóm hàng và thương hiệu. |
| FE-03 | 23 | [Trọng lượng](../../../apps/web/src/features/products/ProductInfoFields.tsx#L183) có g/kg, [cờ bán](../../../apps/web/src/features/products/UnitSetupEditor.tsx#L77) theo đơn vị. Cần kiểm hướng dẫn và hai trạng thái bật/tắt trên form. |
| FE-03 | 45 | Đã kiểm nhập 2 hộp × 6 thành 12 và khóa hệ số. Còn ca bán 2 lốc × 4 giảm 8, giá gợi ý 1.000.000 sửa thành 950.000 và từ chối hệ số không dương. |

BE-12 và FE-09 đã bắt đầu phần bảng giá phụ qua [API bảng giá](../../../apps/server/src/bootstrap/controllers/pricing.controller.ts#L19) và [màn tạo bảng](../../../apps/web/src/features/products/PriceListSettings.tsx#L23). Nghiệm thu HH21 chưa bao gồm toàn bộ SCR-PRICE-001.

## Kiểm lại HH43 · 16/12/2026

**CHƯA ĐƯỢC DEPLOY**. Đã xử lý ca giao diện thất bại ở lượt đầu. Chưa kiểm lại toàn bộ E2E, CI và khôi phục trên staging.

- **Blocker đã kiểm lại** · [Ca Sổ quỹ](../../../tests/ui/cashbook-preview.spec.ts#L35) ban đầu không thấy PT000031. Chạy riêng trước khi sửa đạt 2/2, chưa xác định nguyên nhân duy nhất. Đã yêu cầu dòng tiền mặt xuất hiện lại sau khi xóa bộ lọc trước khi chọn Ngân hàng. Giữ kiểm tra mã phiếu và hai số tiền. Không đổi ứng dụng, dữ liệu mẫu hay thời gian chờ.
- Playwright với playwright.ui.config.ts và 3 worker, lặp cashbook-preview.spec.ts 5 lần đạt 10/10. Toàn bộ giao diện đạt 86/86. Máy chủ xem thử có cảnh báo kết nối API cục bộ cổng 3000. Kết quả này chỉ xác nhận các ca UI.
- pnpm run lint, pnpm run typecheck và pnpm run build đạt. Vite cảnh báo kích thước gói. pnpm run test:unit đạt 27/27 sau khi sửa tên tệp nhật ký không hợp lệ trên Windows. Không cộng trùng lượt này vào 146 ca trước.
- Đã đối chiếu [HH27](../../../tests/integration/product-copy.test.ts#L116) và [bộ cấp mã](../../../apps/server/src/modules/catalog/product-copy.ts#L83). Lượt này không chạy lại PostgreSQL hoặc E2E.
