# Bán hàng và Sổ quỹ

[Tiến độ Store](README.md) · [Khách hàng](customers-checklist.md) · [Báo cáo](reports-checklist.md)

## Đã kiểm trên bản thử

- [x] [Thiết lập giá](../archive/stages-64-122/stage-66-pricing-verification.md) · Giá theo SKU và đơn vị, phân biệt ô trống với giá 0.
- [x] [Phiếu đặt](../archive/stages-64-122/stage-92-booking-pos-handoff.md) · Sửa phiếu, gắn khách và chuyển sang hóa đơn thử.
- [x] [Sổ quỹ](../archive/stages-64-122/stage-98-cashbook-acceptance.md) · Ghi thu, chi, chuyển quỹ và theo dõi cọc theo phạm vi được bật.
- [x] [Hóa đơn và POS](../archive/stages-64-122/stage-104-invoice-pos-acceptance.md) · Kiểm thanh toán, ghi quỹ, tồn và gửi lại lệnh.
- [x] [Vận đơn và giao hàng](../archive/stages-64-122/stage-110-delivery-acceptance.md) · Kiểm bàn giao, lấy hàng, COD và phí hãng.
- [x] [Trả hàng bán](../archive/stages-64-122/stage-116-sales-return-acceptance.md) · Đối chiếu hàng nhập lại với hóa đơn nguồn và xác nhận phiếu chi riêng.

### Chặng 150.1 · BE-12 / FE-09 / API-03 — Công thức giá (23/12/2026)

Bản thử local, chưa nghiệm thu/chưa phát hành. Thêm migration 069; bảng mới có hoặc không có công thức vẫn rỗng, giá đã lưu là snapshot. Admin xem trước tập đích qua mọi trang và xác nhận token; khi giá nguồn/tập đích thay đổi phải xem lại. Chỉ SKU đang kinh doanh/đơn vị bán trực tiếp; không gỡ thành viên (D54).

| Tiêu chí | Kết quả phần đã bật | Bằng chứng |
|---|---|---|
| AC-PRICE-06, 07, 11–15 | Đạt: bốn nguồn công thức; VND/% chính xác half-up; thêm một/tất cả dòng chưa là thành viên; tạo bảng rỗng; áp dụng toàn bộ kết quả lọc, một lỗi không ghi dòng nào | [price-formula.test.ts](../../tests/unit/price-formula.test.ts), [price-list-workspace.test.ts](../../tests/integration/price-list-workspace.test.ts): 28 dòng nhiều trang, giá thiếu, 0, token stale, rollback cả giá/audit trên lỗi ghi; [price-list-workspace.spec.ts](../../tests/ui/price-list-workspace.spec.ts): preview, rõ số đích, xung đột và xác nhận lại |
| AC-PRICE-18, 21, 25 | Đạt: giá đã lưu không đổi khi nguồn đổi; giá vốn/giá nhập cuối theo hệ số đơn vị (giá hiện tại/chung vốn theo đơn vị bán), không ghi tồn/giá vốn/lịch sử; audit cũ/mới và công thức | [price-list-workspace.test.ts](../../tests/integration/price-list-workspace.test.ts), [price-list-workspace.spec.ts](../../tests/e2e/price-list-workspace.spec.ts) |
| AC-PRICE-23 | Đạt giới hạn D54: không mở gỡ thành viên hoặc sửa/xóa/copy cấu hình bảng | [price-list-workspace.test.ts](../../tests/integration/price-list-workspace.test.ts), kiểm route [stage-145-security.test.ts](../../tests/integration/stage-145-security.test.ts) |

OpenAPI/client đã sinh lại; UI và E2E Chromium dùng DB test mới, được dọn sau chạy. Phần AC ngoài nội dung chặng (đa bảng, cột/lọc nâng cao theo đặc tả đầy đủ, bán thực tế áp dụng bảng giá, website) chưa nghiệm thu. Giá vốn Admin; chức năng quản lý bảng và bulk không mở quyền Staff. Không sửa Schedule thay chủ shop.

## Còn mở

- [ ] Đối soát quỹ, số dư đầu kỳ và dữ liệu thật trước khi vận hành. Rà riêng phạm vi Staff theo [nghiệm thu Sổ quỹ](../archive/stages-64-122/stage-98-cashbook-acceptance.md).
- [ ] Kiểm công nợ hợp nhất và hoàn tiền sau thu COD. Đối chiếu [giới hạn giao hàng](../archive/stages-64-122/stage-110-delivery-acceptance.md) với [trả hàng bán](../archive/stages-64-122/stage-116-sales-return-acceptance.md).
- [ ] Chỉ kết nối đơn website khi [ARC-07](arc-07-origin-draft.md) được duyệt. RET-002 vẫn hoãn.

## Chặng 151.4 · Đảo phiếu liên kết NCC và nguồn mã ngân hàng (local, một phần)

- BE-18/FE-16: phiếu thu tay NCC hoàn (SUPPLIER_REFUND) hủy từ Sổ quỹ; hoàn trả nợ âm và hạn mức phiếu trả bằng bút toán đảo, không sửa/xóa chứng từ gốc. Phiếu chi trả nợ tự sinh (SUPPLIER_PAYMENT) chỉ hủy qua chứng từ công nợ nguồn, không cho hủy trực tiếp từ Sổ quỹ.
- Migration 082: bút toán đảo công nợ/cash voucher liên kết một lần, cùng supplier/quỹ, giá trị ngược dấu, source references đúng; chặn SQL đảo rời, sửa/xóa bản ghi đã ghi, đối chiếu ledger và audit. Không thay logic hủy cả hai vế chuyển quỹ. Thiếu quỹ khi đảo thu phải rollback; retry giữ request ID.
- BE-36/FE-33: bỏ danh sách ngân hàng ghi cứng. Admin nhập mã nội bộ theo định dạng DB hiện tại (2–18 ký tự chữ/số in hoa), gợi ý từ quỹ đã cấu hình; mã nhập không được coi là ngân hàng/BIN đã xác minh, không kết nối dịch vụ thật. Danh bạ chính thức và mô hình mã VietQR còn cần nguồn đã duyệt; không phát sinh QR từ mã nội bộ tùy ý.
- Bằng chứng local: supplier-debt.test.ts và cashbook-workspace.test.ts (18/18), supplier-directory.spec.ts và cashbook-reconciliation.spec.ts (Chromium, mock API, 2 ca 151.4, không skip). Chưa nghiệm thu, không bật production. Phần thu nợ khách, phân bổ, số dư đầu kỳ, loại phiếu/in/xuất theo plan 151.1/151.6 còn riêng; không đóng BE-18/FE-16/BE-36/FE-33 toàn bộ.
### Stage 151.3 — POS return financial sources (partial, fixture only)

- Completed manual-booking invoices now return against their original stock movement and actual applied deposit receipts; no new receipt is made on conversion/return. POS customer debt receipts can fund refunds only up to the amount allocated to that invoice, after debt offset. Receipt totals and per-invoice allocations are reconciled.
- Admin confirms actual disbursement separately and selects an active source fund; insufficient balance and repeated/mismatched requests remain guarded. Existing POS direct refund requests retain the original receipt-account fallback.
- Delivery/COD-specific financial returns, carrier return with deposit excess, and production enablement are separate; this slice does not claim those complete.
### Stage 151.3 — Delivered/COD and carrier deposit returns (fixture only)

- Delivered goods can be returned against captured net price and original PICKUP movement; cumulative returned quantity and base units are capped. The return reduces outstanding COD first, with any balance tracked as a separate refund obligation.
- Carrier returns record sellable units only. When applied deposit exceeds residual COD, the amount due to the customer is preserved rather than blocking restock or issuing an automatic refund.
- Admin separately confirms actual refund from a selected active fund against verified COD gross receipt or applied deposit; per-receipt/refund caps, fund balance, source link, replay and audit are enforced. Daily sales/goods/cash reports distinguish returns and actual refunds, and do not infer goods-vs-shipping allocations. Prepayment source adapter requires the reviewed later 089 view migration; real production data and release are not enabled.
