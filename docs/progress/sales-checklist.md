# Bán hàng và Sổ quỹ

[Tiến độ Store](README.md) · [Khách hàng](customers-checklist.md) · [Báo cáo](reports-checklist.md)

## Đã kiểm trên bản thử

- [x] [Thiết lập giá](../archive/stages-64-122/stage-66-pricing-verification.md) · Giá theo SKU và đơn vị, phân biệt ô trống với giá 0.
- [x] [Phiếu đặt](../archive/stages-64-122/stage-92-booking-pos-handoff.md) · Sửa phiếu, gắn khách và chuyển sang hóa đơn thử.
- [x] [Sổ quỹ](../archive/stages-64-122/stage-98-cashbook-acceptance.md) · Ghi thu, chi, chuyển quỹ và theo dõi cọc theo phạm vi được bật.
- [x] [Hóa đơn và POS](../archive/stages-64-122/stage-104-invoice-pos-acceptance.md) · Kiểm thanh toán, ghi quỹ, tồn và gửi lại lệnh.
- [x] [Vận đơn và giao hàng](../archive/stages-64-122/stage-110-delivery-acceptance.md) · Kiểm bàn giao, lấy hàng, COD và phí hãng.
- [x] [Trả hàng bán](../archive/stages-64-122/stage-116-sales-return-acceptance.md) · Đối chiếu hàng nhập lại với hóa đơn nguồn và xác nhận phiếu chi riêng.

## Còn mở

- [ ] Đối soát quỹ, số dư đầu kỳ và dữ liệu thật trước khi vận hành. Rà riêng phạm vi Staff theo [nghiệm thu Sổ quỹ](../archive/stages-64-122/stage-98-cashbook-acceptance.md).
- [ ] Kiểm công nợ hợp nhất và hoàn tiền sau thu COD. Đối chiếu [giới hạn giao hàng](../archive/stages-64-122/stage-110-delivery-acceptance.md) với [trả hàng bán](../archive/stages-64-122/stage-116-sales-return-acceptance.md).
- [ ] Chỉ kết nối đơn website khi [ARC-07](arc-07-origin-draft.md) được duyệt. RET-002 vẫn hoãn.

## Chặng 151.4 · Đảo phiếu liên kết NCC và nguồn mã ngân hàng (local, một phần)

- BE-18/FE-16: phiếu thu tay NCC hoàn (SUPPLIER_REFUND) hủy từ Sổ quỹ; hoàn trả nợ âm và hạn mức phiếu trả bằng bút toán đảo, không sửa/xóa chứng từ gốc. Phiếu chi trả nợ tự sinh (SUPPLIER_PAYMENT) chỉ hủy qua chứng từ công nợ nguồn, không cho hủy trực tiếp từ Sổ quỹ.
- Migration 082: bút toán đảo công nợ/cash voucher liên kết một lần, cùng supplier/quỹ, giá trị ngược dấu, source references đúng; chặn SQL đảo rời, sửa/xóa bản ghi đã ghi, đối chiếu ledger và audit. Không thay logic hủy cả hai vế chuyển quỹ. Thiếu quỹ khi đảo thu phải rollback; retry giữ request ID.
- BE-36/FE-33: bỏ danh sách ngân hàng ghi cứng. Admin nhập mã nội bộ theo định dạng DB hiện tại (2–18 ký tự chữ/số in hoa), gợi ý từ quỹ đã cấu hình; mã nhập không được coi là ngân hàng/BIN đã xác minh, không kết nối dịch vụ thật. Danh bạ chính thức và mô hình mã VietQR còn cần nguồn đã duyệt; không phát sinh QR từ mã nội bộ tùy ý.
- Bằng chứng local: supplier-debt.test.ts và cashbook-workspace.test.ts (18/18), supplier-directory.spec.ts và cashbook-reconciliation.spec.ts (Chromium, mock API, 2 ca 151.4, không skip). Chưa nghiệm thu, không bật production. Phần thu nợ khách, phân bổ, số dư đầu kỳ, loại phiếu/in/xuất theo plan 151.1/151.6 còn riêng; không đóng BE-18/FE-16/BE-36/FE-33 toàn bộ.
