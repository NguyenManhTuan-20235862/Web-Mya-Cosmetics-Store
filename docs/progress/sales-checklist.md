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
