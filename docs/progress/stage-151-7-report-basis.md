# Chặng 151.7 — Kiểm tra basis báo cáo

## Đã kiểm chứng trên nền 080 (19a6e30)

- Báo cáo Bán hàng theo ngày bán: giá trị giao dịch net đã lưu, trừ giá trị trả theo ngày nhận trả, không tăng doanh số khi thu hoặc phân bổ khoản nợ cũ. Cột đã thu/còn phải thu gồm phân bổ đã xác minh đến lúc lập báo cáo; cấn nợ không phải thu tiền.
- Dashboard: tiền hàng thực thu (khác doanh số giao dịch), nhận cọc và thu nợ chỉ tính khi phân bổ hợp lệ. Một phiếu thu chưa phân bổ vẫn xuất hiện đầy đủ ở Báo cáo Thu chi, không xuất hiện như doanh số/tiền hàng đã phân bổ. Số hóa đơn là hóa đơn có thu trong ngày, không phải số hóa đơn mới.
- Báo cáo Hàng hóa lấy net từng dòng và net giá trị trả đã lưu (080), số lượng cơ sở và giá vốn gốc. Không dùng đơn giá hiện tại. Dashboard xếp hạng SKU thực thu vẫn giới hạn POS đã xác minh, chưa tự phân bổ cho giỏ nhiều SKU.
- HTTP `report-basis.test.ts`: bán 2 × 30.000, giảm dòng 10% + giảm tổng 4.000, thành 50.000; thu 20.000, thu nợ 10.000 (phân bổ 4.000, rồi 6.000; một PT duy nhất); trả 1 đơn vị 25.000, cấn 20.000, chi hoàn 5.000. Kết quả: doanh số giao dịch/thu chi/tiền hàng thực thu ròng 25.000; giá vốn ròng 15.000, lợi nhuận gộp 10.000, nợ khách 0. Rerun hồi quy `report-basis`, `invoice-pos`, `delivery-workspace`: 35/35.

## Chưa đóng

- Nhánh này dựa trên 080/071. 083 đã chốt thiết kế hoàn từ nguồn cọc/thu nợ; dashboard đọc xác minh nguồn tương ứng nhưng chưa test hoàn từ hai nguồn trên stack 083.
- 086/087: chờ nguồn COD hoàn sau giao, phân bổ nghĩa vụ/cọc/COD và đảo phiếu thu nợ; chưa thêm hoặc giả lập các khoản vào báo cáo. Chỉ gồm giao 0 phí có nguồn thu COD được xác minh theo logic cũ; COD có phí chưa tách tiền hàng không được giả định 0/hàng nhận đủ.
- Chưa thay đổi cơ sở tính của màn Bán hàng Cuối ngày, không bật production. Sau integration kiểm lại ca COD/cọc/hoàn và chi/đảo NCC, nợ + quỹ + hàng hóa, E2E hệ thống và ma trận SYS-AC.
