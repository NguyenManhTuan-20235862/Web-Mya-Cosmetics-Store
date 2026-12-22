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

### Stage 151.3 — Delivered/COD and carrier deposit returns (fixture only)

- Delivered goods can be returned against captured net price and original PICKUP movement; cumulative returned quantity and base units are capped. The return reduces outstanding COD first, with any balance tracked as a separate refund obligation.
- Carrier returns record sellable units only. When applied deposit exceeds residual COD, the amount due to the customer is preserved rather than blocking restock or issuing an automatic refund.
- Admin separately confirms actual refund from a selected active fund against verified COD gross receipt or applied deposit; per-receipt/refund caps, fund balance, source link, replay and audit are enforced. Daily sales/goods/cash reports distinguish returns and actual refunds, and do not infer goods-vs-shipping allocations. Prepayment source adapter requires the reviewed later 089 view migration; real production data and release are not enabled.
