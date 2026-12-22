# Chặng 151.7 — Ma trận SYS-AC và kiểm xuyên suốt

Nguồn [SYS-AC-01–22](../../docs-spec/06-testing/system-acceptance-v1.0.md), ADR và quyết định chủ dự án ngày 23/12/2026. Kết quả dưới đây là trên fixture local, không phải nghiệm thu chủ shop hoặc xác nhận production. Chặng 151 còn đang ghép các nhánh công nợ/giảm giá/đơn giao/hoàn trả/quyền/mẫu in.

| Mã | Kết luận | Bằng chứng và điều còn mở |
|---|---|---|
| SYS-AC-01 | Đạt phần local | inventory-post.test.ts và invoice-pos.test.ts kiểm tồn không đủ, không ghi tồn dở. Chạy lại trên stack 151. |
| SYS-AC-02 | Đạt phần local | inventory-post.test.ts, local-pos-source.test.ts kiểm race/retry, chỉ một giao dịch thành công. |
| SYS-AC-03 | Đạt phần local | purchase-return-post.test.ts + local-pos-source.test.ts kiểm tổng đơn vị quy đổi. |
| SYS-AC-04 | Đạt phần local | booking-demand.test.ts kiểm phiếu đặt không giữ tồn. |
| SYS-AC-05 | Đạt phần local | delivery-workspace.test.ts và system-flow.spec.ts: lập hóa đơn chưa trừ tồn, giao tới Đã lấy hàng trừ một lần. |
| SYS-AC-06 | Đạt phần local | purchase-return-post.test.ts kiểm tồn đầu âm và kiểm kho về 0 qua chứng từ; số thật DATA-01 còn mở. |
| SYS-AC-07 | Đạt phần POS | sales-return-workspace.spec.ts, system-flow.spec.ts: nhận hàng và chi hoàn riêng biệt; trả có cọc/COD cần 151.3. |
| SYS-AC-08 | Đạt phần POS | invoice-pos.test.ts giới hạn lượng trả; cần giới hạn chung qua mọi nguồn 151.3, RET-002 hoãn. |
| SYS-AC-09 | Hoãn | Đổi hàng/Trả nhanh không bật ghi thật theo ADR 0018. |
| SYS-AC-10 | Chưa đủ | cashbook-workspace.test.ts kiểm cọc chuyển POS; cọc chuyển giao hàng và hủy/reopen chờ 151.2. |
| SYS-AC-11 | Đạt phần local | receipt-workspace-post, inventory-post, invoice-pos, cashbook-workspace, các fixture retry; kiểm lại retry nguồn mới. |
| SYS-AC-12 | Đạt phần local | delivery-workspace E2E: giao thành công nhưng chưa xác nhận COD không tự ghi thu. |
| SYS-AC-13 | Đạt phần local | system-flow E2E + delivery-workspace: thu COD tổng 33.000, phí 3.000, ròng 30.000; không đồng nhất gross COD với doanh thu. |
| SYS-AC-14 | Đạt phần chặn | Migration 066 và stocktake-finalization chặn hủy cân bằng; POS đã xuất dùng trả hàng, chưa đủ reversal nguồn công nợ/COD 151.2–151.4. |
| SYS-AC-15 | Đạt phần local | sales-return-workspace và system-flow: báo cáo Cuối ngày, Dashboard theo basis; cần đối soát toàn bộ nguồn mới 151.7. |
| SYS-AC-16 | Đạt phần đã bật | price-list-workspace, receipt-history, receipt-workspace-post lưu nguồn; PDF worker và nguồn mới 151.6 cần kiểm tích hợp. |
| SYS-AC-17 | Chưa đủ | Kernel phân bổ chính xác 151.2 và phân bổ thu nợ 151.1 trên nhánh riêng; chưa ghép vào hóa đơn giao có cọc và COD. |
| SYS-AC-18 | Đạt phần NCC local | supplier-debt.test.ts 149.2 kiểm điều chỉnh không dòng tiền, không sửa phiếu gốc; khách 151.1 kiểm trên nhánh riêng. |
| SYS-AC-19 | Đạt phạm vi đã bật | Checklist 148, catalog UI không Kênh bán; chưa rà mọi đường dẫn export/151 mới. |
| SYS-AC-20 | Chưa đủ | stage150 Keycloak + quyền báo cáo, 151.5 Staff POS riêng; kiểm mọi route mới và PDF 151.6 sau ghép, Sổ quỹ mặc định Admin. |
| SYS-AC-21 | Hoãn phần Pending | Giữ cờ production và các chức năng ẩn theo DEC-PND-007, không bật trái phạm vi. |
| SYS-AC-22 | Đạt phần POS/không COD | invoice-pos, delivery-workspace retry và hàng còn bán được; trả sau COD/cọc chờ 151.3. |

## Fixture Chromium

`tests/fixtures/run-system-flow-e2e.mjs` chỉ chạy với `mya_system_browser_test` loopback, migration đầy đủ, không gieo tồn/quỹ. Dùng trình duyệt thực và API để lập/hoàn thành phiếu nhập 10 SKU đơn vị giá vốn 15.000 (nợ NCC 150.000, chưa trả), bán POS 2 đơn vị thu 60.000, lập giao hàng không trừ tồn, lấy 1 đơn vị, giao thành công/xác nhận COD thu 33.000 và phí 3.000, nhận trả 1 đơn vị từ hóa đơn POS và hoàn 30.000, xem Sổ quỹ và Báo cáo Cuối ngày.

Kỳ vọng cuối: tồn 8, giá vốn 15.000, nợ NCC 150.000, quỹ tổng 60.000, doanh thu thuần 60.000. Không phải ca trả lại chính hóa đơn COD; không chứng minh cọc, thu nợ khách hoặc trả COD đã được triển khai. CI runner xác nhận đúng 1/1, không skip. Thử trên stack 151.1–6 sau khi tích hợp; thêm ca giao COD có cọc/hoàn và báo cáo khoản thu nợ thật trước khi đóng SYS-AC-07/10/17/20/22, API-04/TEST-04/05. Không bật production.
