# Integration Register — Báo cáo hàng hóa

Không sửa nguồn. Đọc các hợp đồng canonical; không đóng dependency cũ.

| Nguồn | Hợp đồng đọc |
|---|---|
| BR-REV/BR-RSALES | Phân biệt thực thu và ngày giao dịch; thống nhất phép tính khi cùng basis |
| Invoice/BR-SRET/BR-DEL | Dòng bán/trả, giá/discount snapshot, sale event, cost event; RET-002 Draft giữ nguyên; DEL xuất khi Đã lấy hàng |
| Inventory/Product | Ledger SKU vật lý, cost as-of, factor lịch sử, Product ID và nhóm |
| Purchase/Stocktake | Biến động đã posting, không đọc phiếu tạm như tồn |
| Report Viewer/Chart/Employee | Snapshot, quyền field, export, audit |

| ID | Pending / điều kiện đóng |
|---|---|
| DEP-RGOODS-001 | UI bốn mối quan tâm, Loại hàng, dropdown khác, mode và các ảnh REM-REPORT-034–049; chưa kích hoạt phần thiếu. |
| DEP-RGOODS-002 | Ngày giao dịch canonical, cutoff, trạng thái hợp lệ, hủy/as-of, date range; không thay BR-REV thực thu hoặc tự định nghĩa sale posting. |
| DEP-RGOODS-003 | Snapshot giá/giảm giá, rounding, phân bổ toàn phiếu và hàng trả, zero denominator; tie-break rounding còn mở nếu chưa có nguồn. |
| DEP-RGOODS-004 | RET-002 Draft, hàng đổi, phí, cấn nợ, hoàn nhập hàng hỏng, giao hàng/COD; giữ gate nguồn; không tạo posting. |
| DEP-RGOODS-005 | Factor lịch sử, đơn vị không tương thích, xếp hạng khác đơn vị; mapping nhóm đại diện đa nhóm và lịch sử phân loại. |
| DEP-RGOODS-006 | Lợi nhuận match sale/return với cost xuất/hoàn lịch sử; cost thiếu, giá trị âm, thời điểm xuất khác bán, dữ liệu hồi tố; không mặc định 0. |
| DEP-RGOODS-007 | Giá trị kho as-of, tồn âm, cost thiếu, opening balance, event cutoff, lịch sử/đảo ledger; phương pháp giá vốn theo Inventory. |
| DEP-RGOODS-008 | Xuất file mẫu, hành vi click mã hàng, quyền chi tiết, audit, snapshot, API, hiệu năng, accessibility, nghiệm thu thật. |

Nguồn: [BR-REV](../../04-business-rules/revenue-rules.md) · [Inventory](../../04-business-rules/inventory-rules.md) · [BR-DEL](../../04-business-rules/delivery-rules.md) · [BR-SRET](../../04-business-rules/sales-return-rules.md) · [Báo cáo bán hàng](report-sales-integration-register.md) · [Báo cáo đặt hàng](report-booking-integration-register.md) · [Viewer](../../03-feature-specs/common/FT-COMMON-005-report-viewer.md) · [Chart](../../03-feature-specs/common/FT-COMMON-006-report-chart.md).
