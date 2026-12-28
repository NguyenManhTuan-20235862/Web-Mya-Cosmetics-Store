# Chặng 151.7 — Ma trận SYS-AC và kiểm xuyên suốt

Nguồn [SYS-AC-01–22](../../docs-spec/06-testing/system-acceptance-v1.0.md), ADR và quyết định chủ dự án ngày 23/12/2026. Kết quả dưới đây là trên fixture local, không phải nghiệm thu chủ shop hoặc xác nhận production. Chặng 151 tích hợp các nhánh công nợ/giảm giá/đơn giao/hoàn trả/quyền/mẫu in; còn các điểm hoãn và nghiệm thu người dùng.

| Mã | Kết luận | Bằng chứng và điều còn mở |
|---|---|---|
| SYS-AC-01 | Đạt phần local | inventory-post.test.ts và invoice-pos.test.ts kiểm tồn không đủ, không ghi tồn dở. Chạy lại trên stack 151. |
| SYS-AC-02 | Đạt phần local | inventory-post.test.ts, local-pos-source.test.ts kiểm race/retry, chỉ một giao dịch thành công. |
| SYS-AC-03 | Đạt phần local | purchase-return-post.test.ts + local-pos-source.test.ts kiểm tổng đơn vị quy đổi. |
| SYS-AC-04 | Đạt phần local | booking-demand.test.ts kiểm phiếu đặt không giữ tồn. |
| SYS-AC-05 | Đạt phần local | delivery-workspace.test.ts và system-flow.spec.ts: lập hóa đơn chưa trừ tồn, giao tới Đã lấy hàng trừ một lần. |
| SYS-AC-06 | Đạt phần local | purchase-return-post.test.ts kiểm tồn đầu âm và kiểm kho về 0 qua chứng từ; số thật DATA-01 còn mở. |
| SYS-AC-07 | Đạt phần local | system-flow.spec.ts: POS có công nợ cấn trước và hoàn tách riêng; đơn giao từ phiếu đặt có cọc, trả trước, COD đã thu, trả và chi hoàn từ các nguồn đã đối soát. |
| SYS-AC-08 | Đạt phần local | invoice-pos.test.ts, delivery-workspace.test.ts kiểm giới hạn lượng trả và lịch sử nguồn; RET-002 hoãn. |
| SYS-AC-09 | Hoãn | Kết quả lịch sử 151. DEC-174-001/002/003 thay phần gate này: xem [bàn giao 174](stage-174-handoff.md) và đề nghị nghiệm thu trên dữ liệu mẫu; chưa tự nghiệm thu. |
| SYS-AC-10 | Đạt phần local | cashbook-workspace.test.ts kiểm cọc chuyển POS; delivery-workspace.test.ts và report-basis.test.ts kiểm cọc chuyển giao, trả trước, hủy/reopen không nhân đôi tiền; system-flow có cọc + COD. |
| SYS-AC-11 | Đạt phần local | receipt-workspace-post, inventory-post, invoice-pos, cashbook-workspace, các fixture retry; kiểm lại retry nguồn mới. |
| SYS-AC-12 | Đạt phần local | delivery-workspace E2E: giao thành công nhưng chưa xác nhận COD không tự ghi thu. |
| SYS-AC-13 | Đạt phần local | system-flow E2E + delivery-workspace: thu COD tổng 21.000, phí 3.000, ròng 18.000, bên cạnh cọc/trả trước; không đồng nhất gross COD với doanh thu. |
| SYS-AC-14 | Đạt phần chặn | Migration 066 và stocktake-finalization chặn hủy cân bằng; POS đã xuất dùng trả hàng, chưa đủ reversal nguồn công nợ/COD 151.2–151.4. |
| SYS-AC-15 | Đạt phần local | report-basis.test.ts và system-flow: doanh số net, số lượng/giá vốn lịch sử, tiền hàng thực thu theo phân bổ, sổ quỹ theo phiếu thực tế; COD có phí chưa tách được tiền hàng theo từng lần thanh toán vẫn giới hạn Dashboard. |
| SYS-AC-16 | Đạt phần đã bật | price-list-workspace, receipt-history, receipt-workspace-post lưu nguồn; PDF worker và nguồn mới 151.6 cần kiểm tích hợp. |
| SYS-AC-17 | Đạt phần local | Kernel 151.2, phân bổ thu nợ và snapshot giảm giá; system-flow xác nhận chứng từ net và cọc/trả trước/COD khác giá trị hàng. |
| SYS-AC-18 | Đạt phần local | supplier-debt.test.ts và customer-debt-reversal.test.ts kiểm điều chỉnh không dòng tiền, đảo riêng phiếu hợp lệ và giữ nguồn; report-basis.test.ts kiểm báo cáo không sửa kỳ gốc khi đảo thu nợ. |
| SYS-AC-19 | Đạt phạm vi đã bật | Checklist 148, catalog UI không Kênh bán; chưa rà mọi đường dẫn export/151 mới. |
| SYS-AC-20 | Chưa đủ | stage150 Keycloak + quyền báo cáo, 151.5 Staff POS riêng; kiểm mọi route mới và PDF 151.6 sau ghép, Sổ quỹ mặc định Admin. |
| SYS-AC-21 | Hoãn phần Pending | Giữ cờ production và các chức năng ẩn theo DEC-PND-007, không bật trái phạm vi. |
| SYS-AC-22 | Đạt phần local | invoice-pos, delivery-workspace, system-flow: hàng còn bán được, trả theo lượng còn lại và giá vốn gốc; cọc/COD và thực chi riêng đúng nguồn. |

## Fixture Chromium

`tests/fixtures/run-system-flow-e2e.mjs` chỉ chạy với `mya_system_browser_test` loopback, migration đầy đủ, không gieo tồn/quỹ. Dùng trình duyệt thực và API lập/hoàn thành phiếu nhập 10 đơn vị giá vốn 15.000, nợ NCC 150.000. POS 2 × 30.000 giảm 10% dòng + 4.000 toàn phiếu thành 50.000; nhận 20.000, thu nợ 10.000. Trả NCC 10.000 rồi đảo khoản trả, nợ khôi phục 150.000. Nhận lại 1 đơn vị POS giá trị net 25.000, cấn nợ 20.000, thực chi 5.000 từ quỹ đã chọn, nguồn là PT thu nợ. Đơn giao từ phiếu đặt giảm 3.000, hàng 27.000 + phí giao 3.000; cọc 5.000, trả trước 4.000, COD 21.000/ phí hãng 3.000. Lập đơn không trừ tồn, lấy hàng trừ 1; giao thành công và ghi COD riêng. Nhận trả đúng đơn COD: giá trị hàng 27.000, không cấn nợ đã thu, chi hoàn 21.000 từ nguồn COD, 5.000 nguồn cọc và 1.000 tiền trả trước; quỹ thực chi được chọn. Báo cáo không tính phí giao là doanh số, không nhân đôi thu nợ/cọc/prepay.

Kỳ vọng cuối: tồn 9, giá vốn 15.000, nợ NCC 150.000, nợ khách 0, quỹ tổng 25.000 (tiền mặt 24.000, ngân hàng 1.000), doanh thu giao dịch ròng 25.000, giá vốn ròng 15.000, lợi nhuận gộp 10.000. Runner thực tế trên fixture cách ly với 086/089/090 + adapter 414d0be: 1/1 pass, 0 skip, SQL cuối khớp tồn 9, NCC 150.000, tổng quỹ 25.000, hàng trả và tiền hoàn COD 27.000; API/UI khớp nợ khách 0 và hai quỹ. Regression report/delivery/customer debt/reversal 27/27. Không phải nghiệm thu production. Còn DATA số dư và số quỹ thật, ARC-07, RET-002, máy in thật, người bán trên chứng từ, quyền và cổng production theo phê duyệt.
