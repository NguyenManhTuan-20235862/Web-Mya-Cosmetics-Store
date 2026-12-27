# Mua hàng và kho

[Tiến độ Store](README.md) · [Thiết lập hàng hóa](goods-settings-checklist.md)

## Đã kiểm trên bản thử

- [x] [Nhà cung cấp](../archive/stages-35-63/stage-42-43-verification.md) · Danh sách, hồ sơ, lịch sử nhập và xuất tệp.
- [x] [Nhập hàng và trả hàng nhập](../archive/stages-35-63/stage-59-verification.md) · Phân biệt giá trống và giá 0, hoàn thành chỉ ghi tồn một lần, kiểm phiếu nguồn và chặn trả vượt.
- [x] [Kiểm kho](../archive/stages-35-63/stage-59-verification.md) · Quyền truy cập từ Thẻ kho, đếm lại khi tồn đổi, cân bằng và hủy nháp. [Hồi quy chặng 143](../archive/stages-123-143/stage-143-backend.md) kiểm số đếm trước khi xác nhận.
- [x] Chặng 149.1 (23/12/2026) · Khóa nghiệp vụ phiếu đã cân bằng tại PostgreSQL (migration 066), kể cả SQL trực tiếp. Ghi nhận kiểm thử cục bộ, **chưa nghiệm thu chủ shop/CI**.

  | Mã | Tiêu chí | Kết quả local | Bằng chứng |
  |---|---|---|---|
  | DB-07 | Chặn đổi trạng thái, snapshot, dòng, xóa sau BALANCED; chỉ cho sửa ghi chú với version/timestamp; khóa cả hai phiếu nếu chuyển dòng. | Đạt | [stocktake-finalization.test.ts](../../tests/integration/stocktake-finalization.test.ts): SQL UPDATE/DELETE/INSERT bị chặn 23514, rollback/reapply không đổi dữ liệu, quan sát khóa PostgreSQL khi cân bằng cạnh tranh. |
  | BE-10 | DRAFT không ghi tồn; kiểm đếm lại khi tồn đổi; cân bằng một lần, giá vốn/snapshot, hủy nháp, ghi chú đã cân bằng kèm audit và giữ tồn. | Đạt các ca đã chạy | [stocktake-finalization.test.ts](../../tests/integration/stocktake-finalization.test.ts), [stocktake-drafts.test.ts](../../tests/integration/stocktake-drafts.test.ts), [stocktake-draft-edit.test.ts](../../tests/integration/stocktake-draft-edit.test.ts), [stocktake-files.test.ts](../../tests/integration/stocktake-files.test.ts), [stocktake-favorites.test.ts](../../tests/integration/stocktake-favorites.test.ts), [stocktake-directory.test.ts](../../tests/integration/stocktake-directory.test.ts) — tổng 15/15 trên PostgreSQL test. |
  | FE-08 | Tạo SKU ngay phiếu tạm, giữ 0 khác null; xác nhận cân bằng/hủy tạm; nhập XLSX không áp dụng khi sai, kiểm lại tồn; đi từ Dashboard/Thẻ kho tới phiếu. | Đạt các ca đã bật đã chạy | [stocktake-draft.spec.ts](../../tests/e2e/stocktake-draft.spec.ts), [stocktake-finalize.spec.ts](../../tests/e2e/stocktake-finalize.spec.ts), [stocktake-workspace.spec.ts](../../tests/e2e/stocktake-workspace.spec.ts) 3/3 E2E trên DB riêng; [stocktake-production.spec.ts](../../tests/ui/stocktake-production.spec.ts), [stocktake-xlsx.spec.ts](../../tests/ui/stocktake-xlsx.spec.ts) 4/4 UI. |

  [FT-IC-018](../../docs-spec/03-feature-specs/hang-hoa/kiem-kho/stocktake-actions.md) **Hoãn** theo chủ dự án xác nhận 23/12: không sửa tồn trực tiếp ở Hàng hóa, luôn lập phiếu kiểm kho để điều chỉnh. Các AC/TC cho tự động từ Hàng hóa được ghi chú Hoãn tại [AC](../../docs-spec/06-testing/hang-hoa/kiem-kho/list-acceptance-criteria.md) và [TC](../../docs-spec/06-testing/hang-hoa/kiem-kho/list-test-cases.md); chưa đóng TEST-03 hay nghiệm thu chính thức. Không có thay đổi API/schema dữ liệu ngoài hai trigger, không bật cờ production.

- [x] [Thiết lập Mua hàng](../archive/stages-64-122/stage-69-purchase-settings-verification.md) · Đã nghiệm thu phạm vi chặng 67–69.

### Chặng 149.4 · BE-08 / FE-06 — Import XLSX phiếu nhập

| Tiêu chí | Kết quả local | Bằng chứng |
|---|---|---|
| IMP2-D36–38 / AC-IMP2-25 | Đạt: tải mẫu Store, kiểm mã đơn vị chính xác, giữ số 0 đầu, giá trống khác 0, giảm giá và lỗi theo dòng; không áp một phần | [receipt-xlsx.spec.ts](../../tests/ui/receipt-xlsx.spec.ts), [receipt-draft-workspace.test.ts](../../tests/integration/receipt-draft-workspace.test.ts) |
| Nháp, trùng dòng hiện tại và an toàn | Đạt: xem trước, bỏ qua hoặc ghi đè; không cộng dòng, không tự tạo SKU, không ghi tồn cho đến khi hoàn thành theo luồng riêng | [receipt-workspace.spec.ts](../../tests/e2e/receipt-workspace.spec.ts) — ca `receipt XLSX previews all rows...` (không skip) |

Kiểm thử local: integration + OpenAPI 7/7, Chromium UI 6/6 gồm parser chung, E2E trực tiếp 1/1 trên DB thử riêng; lint thay đổi, typecheck và build đạt. Chưa xác minh CI trên GitHub, không đánh dấu nghiệm thu hoặc bật cờ production. Mẫu KiotViet và import NCC không thuộc phạm vi.

## Còn mở

- [x] FE-05 · Đối soát chi tiết và số dư khi có sổ công nợ nhà cung cấp. Đạt: `supplier-debt.test.ts`; FE-05 đã nghiệm thu.
- [x] TEST-03 · Đối chiếu toàn bộ tiêu chí và các ca hoãn trước khi đóng cụm. Xem [kết luận chặng 59](../archive/stages-35-63/stage-59-verification.md). **27/12/2026:** đã đối chiếu [ma trận 544 tiêu chí](stage-150-acceptance-matrix.md): 516 đạt, 28 hoãn có lý do. Chờ chủ dự án nghiệm thu TEST-03.
- [x] FE-04 · Kiểm quan hệ cha–con và thứ tự nhóm trên báo cáo có bộ lọc nhóm theo [TC-SGO-X10](goods-settings-checklist.md#L162). Đạt: `tests/e2e/stocktake-criteria.spec.ts`.

## Chặng 149.2 · Công nợ NCC (local, chưa nghiệm thu)

- Theo xác nhận 23/12/2026, điều chỉnh giảm và chiết khấu không vượt nợ đang ghi sổ. Không tự ghi số dư đầu kỳ hay thay phiếu cũ; số âm là NCC nợ lại, không coi là nợ phải trả.
- Migration 067 giữ dữ liệu phiếu cũ; sổ hợp nhất biến động phiếu nhập, trả, thanh toán, điều chỉnh và chiết khấu. Số dư lịch sử tính trước lọc. Số mua dùng snapshot chứng từ đã hoàn thành, kỳ theo ngày hoàn thành giờ Việt Nam. Nợ ghi nhận và tổng mua được ghi rõ chưa đối soát nguồn thật.
- Admin bản thử cô lập: thanh toán dùng quỹ, một chứng từ và phiếu chi trong transaction; kiểm khóa, số dư, replay và audit. Không bật production. SUP-AC23–32, 39–41: kiểm API bằng supplier-debt.test.ts; UI chưa chạy Chromium riêng. DATA-01 và số dư thật còn mở.

## Chặng 149.3 · Thanh toán nhập bằng ngân hàng và NCC hoàn tiền (local, chưa nghiệm thu)

- BE-08/FE-06: quỹ ngân hàng đang hoạt động chỉ được chọn trên bản thử, khóa quỹ cùng transaction với nhập kho; chặn thiếu quỹ, không tự hoàn thành khi thanh toán lỗi. Giữ nguyên phạm vi quỹ tiền mặt ngoài bản thử.
- BE-09/FE-07: DEC-PND-002 giảm nợ theo giá trị trả; khi nợ âm, Admin ghi tay phiếu thu tham chiếu phiếu trả hoàn thành. Chặn thu vượt khoản NCC nợ lại hoặc vượt phần giá trị phiếu trả chưa nhận hoàn. Kết nối một phiếu thu, audit, replay; không tự gửi tiền hoặc thay phiếu nguồn.
- Bằng chứng: supplier-debt.test.ts (chưa trả, trả một phần, trả đủ rồi trả hàng; tiền ngân hàng và nợ khớp, retry, sai tham chiếu/vượt nợ, thiếu quỹ rollback); receipt-workspace-post.test.ts; purchase-return-post.test.ts; supplier-directory.spec.ts (Chromium mô phỏng API, bỏ qua không ghi tiền, xác nhận và tham chiếu hợp lệ). Còn đối soát số dư thật và hủy phiếu nguồn thuộc 151.4; không bật production.
