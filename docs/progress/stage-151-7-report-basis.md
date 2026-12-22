# Chặng 151.7 — Kiểm tra basis báo cáo

## Đã kiểm chứng trên nền 080 (19a6e30)

- Báo cáo Bán hàng theo ngày bán: giá trị giao dịch net đã lưu, trừ giá trị trả theo ngày nhận trả, không tăng doanh số khi thu hoặc phân bổ khoản nợ cũ. Cột đã thu/còn phải thu gồm phân bổ đã xác minh đến lúc lập báo cáo; cấn nợ không phải thu tiền.
- Dashboard: tiền hàng thực thu (khác doanh số giao dịch), nhận cọc và thu nợ chỉ tính khi phân bổ hợp lệ. Một phiếu thu chưa phân bổ vẫn xuất hiện đầy đủ ở Báo cáo Thu chi, không xuất hiện như doanh số/tiền hàng đã phân bổ. Số hóa đơn là hóa đơn có thu trong ngày, không phải số hóa đơn mới.
- Báo cáo Hàng hóa lấy net từng dòng và net giá trị trả đã lưu (080), số lượng cơ sở và giá vốn gốc. Không dùng đơn giá hiện tại. Dashboard xếp hạng SKU thực thu vẫn giới hạn POS đã xác minh, chưa tự phân bổ cho giỏ nhiều SKU.
- HTTP `report-basis.test.ts`: bán 2 × 30.000, giảm dòng 10% + giảm tổng 4.000, thành 50.000; thu 20.000, thu nợ 10.000 (phân bổ 4.000, rồi 6.000; một PT duy nhất); trả 1 đơn vị 25.000, cấn 20.000, chi hoàn 5.000. Kết quả: doanh số giao dịch/thu chi/tiền hàng thực thu ròng 25.000; giá vốn ròng 15.000, lợi nhuận gộp 10.000, nợ khách 0. Rerun hồi quy `report-basis`, `invoice-pos`, `delivery-workspace`: 35/35.

## Tích hợp 083/086/089/090

- Dùng view nguồn hoàn 083, bao gồm PT công nợ và cọc tiền hàng, quỹ thực chi không phải quỹ nguồn. Test đã hoàn từ PT thu nợ qua quỹ khác.
- 086/089: Bán hàng dùng tổng tiền hàng đã xác minh từ COD, cọc và trả trước, cấn nghĩa vụ theo debt_offset (không dùng toàn bộ giá trị hàng trả). Hàng hóa lấy net giá trị hàng trả và giá vốn gốc. Thu chi đọc phiếu thu/chi thực tế. Dashboard nhận cọc khi phân bổ, ghi ngược khi giải phóng cọc, nhận trả trước và ghi âm hoàn khi hủy (giao hàng không có phí hoặc đã phân bổ tiền hàng); không giả doanh thu của đơn giao có phí chưa tách tiền hàng. 090: sự kiện đảo chỉ đảo phần đã phân bổ vào Dashboard ở ngày đảo, không sửa ngày gốc; toàn bộ PT đảo trên Thu chi, nợ được khôi phục.
- Regression trên stack 083/086/089/090 cùng 414d0be: `report-basis`, `delivery-workspace`, `customer-debt-reversal`, `customer-delivery-debt` 27/27, lint mục thay đổi đạt. E2E Chromium tích hợp 086/089/090+414d0be: runner 1/1 pass, 0 skip (27,2 giây test), SQL cuối đối soát tồn 9, nợ NCC 150.000, quỹ 25.000, giá trị trả COD và thực chi hoàn 27.000; UI/API xác nhận nợ khách 0, tiền mặt 24.000/ngân hàng 1.000, doanh thu giao dịch 25.000, giá vốn ròng 15.000, lợi nhuận gộp 10.000.
- Không đổi cơ sở tính của màn Bán hàng Cuối ngày theo ngày bán; số tiền thực thu không trộn với số lượng hoặc giá vốn. Không bật production. Chưa xác minh tiền hàng theo từng khoản thanh toán của giao hàng có phí khi chưa có nguồn phân bổ; nhãn Dashboard thể hiện giới hạn này.
