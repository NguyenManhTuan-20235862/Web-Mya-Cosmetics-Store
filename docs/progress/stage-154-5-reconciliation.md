# 154.5 - Đối chiếu số liệu (TEST-06)

Kiểm thử `tests/integration/report-reconciliation154.test.ts`: **154.5 reconciles sale-date reports against two days of actual receipts, COD and refunds**.

Dùng API thật với PostgreSQL cô lập `*_test`; đặt đồng hồ tiến trình ở ngày nghiệp vụ hôm qua/vào đầu hôm nay, sau đó trở về đồng hồ thật trước ghi PC hoàn tiền (handler PC dùng PostgreSQL now()). Mỗi giao dịch được gọi qua endpoint như bình thường và ghi chứng từ bất biến, biến động kho và phiếu quỹ; không UPDATE cột thời gian sau ghi, không sinh dòng tiền bằng SQL. Kiểm thử đối chiếu đủ 7 voucher, ngày ghi và số tiền riêng từng dòng. Dữ liệu gốc là tồn mở 10 × 15.000, hai quỹ, một khách và một SKU fixture. Không dữ liệu thật.

| Số liệu (VND) | Ngày bán | Ngày nhận thu nợ/COD/trả | Cả hai ngày |
|---|---:|---:|---:|
| Cuối ngày – Bán hàng / Hàng hóa; Bán hàng – Thời gian / Lợi nhuận gộp; Hàng hóa – Bán hàng | 77.000 | −25.000 | 52.000 |
| Bán hàng – Trả hàng (giá trị dương) | 0 | 25.000 | 25.000 |
| Cuối ngày – Thu chi / Sổ quỹ (biến động thực) | 29.000 | 15.000 | 44.000 |
| Tổng quan (tiền hàng được xác minh đã nhận, trừ hoàn thực chi) | 28.100 | 14.900 | 43.000 |

- Bán POS 2 × 30.000 giảm dòng 10% rồi giảm toàn phiếu 4.000 -> 50.000; nhận tiền 20.000, nợ 30.000. Hôm sau thu nợ 10.000, trả 1 đơn vị trị giá 25.000; bù trừ nợ 20.000, thực hoàn 5.000. Tiền hàng POS thu ròng 25.000, công nợ POS còn 0.
- Đặt giao hàng 1 × 30.000 giảm 3.000 -> 27.000 tiền hàng + 3.000 phí giao. Nhận cọc 5.000, trả trước 4.000, thu COD một phần hôm sau 11.000 gross (10.000 thực vào quỹ + 1.000 phí hãng). Tiền hàng đã thu 18.000 (= 20.000 × 27.000 / 30.000), phí giao đã nhận 2.000. Còn phải thu tiền hàng 9.000; COD còn 10.000 cả phí giao. Chênh Sổ quỹ và Tổng quan 1.000 = 2.000 phí giao nhận − 1.000 phí hãng, không đưa phí giao vào doanh thu.
- Doanh thu thuần 52.000 − giá vốn ròng 30.000 = lợi nhuận gộp 22.000; tồn 8 đơn vị. Khoản thu một phần không đổi ngày ghi nhận doanh thu. Hai ngày được đối chiếu độc lập và gộp.
- Snapshot báo cáo được kiểm tra đọc lại cùng nội dung, Staff không được đọc/xuất snapshot Admin; CSV phải khớp tổng 52.000. Đối soát Cashbook bằng API reconciliation, tổng voucher và số dư.
- API-05 đóng sau 155.1/155.2 theo plan; không đánh dấu nghiệm thu production.

**Trạng thái:** tích hợp 154.1–154.4: `corepack pnpm exec vitest run tests/integration/report-reconciliation154.test.ts --testTimeout 60000` đạt 1/1 (24,33 giây), DB `mya_154reconcile_test` đã xóa. Đối chiếu đủ bảy voucher và toàn bộ tổng ở bảng, không skip. Không phải nghiệm thu của chủ dự án.
