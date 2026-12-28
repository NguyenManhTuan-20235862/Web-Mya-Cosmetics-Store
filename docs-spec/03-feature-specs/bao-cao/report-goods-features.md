# Feature specification — Báo cáo hàng hóa

| ID | Tên | RGOODS-D |
|---|---|---|
| FT-REPORT-030 | Phạm vi, mode, trạng thái | 001–012 |
| FT-REPORT-031 | Bộ lọc ngày và hàng hóa | 013–025 |
| FT-REPORT-032 | Gộp Product, đơn vị, nhóm | 026–037 |
| FT-REPORT-033 | Top10 doanh thu thuần | 038–050 |
| FT-REPORT-034 | Top10 số lượng ròng | 038–050 |
| FT-REPORT-035 | Report Viewer Bán hàng | 051–064 |
| FT-REPORT-036 | Cơ sở ghi nhận, phân bổ và đổi trả | 065–078 |
| FT-REPORT-037 | Lợi nhuận gộp — nguyên tắc | 079–086 |
| FT-REPORT-038 | Giá trị kho — nguyên tắc | 087–095 |
| FT-REPORT-039 | Xuất nhập tồn tổng hợp — nguyên tắc | 096–105 |
| FT-REPORT-040 | Xuất nhập tồn chi tiết — nguyên tắc | 106–109 |
| FT-REPORT-041 | Xuất, in, snapshot | 110–114 |
| FT-REPORT-042 | RBAC, Audit, trạng thái và tích hợp | 115–125 |

Chi tiết UI và hợp đồng: [SCR-REPORT-004](../../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md). Các FT-REPORT-037–040 chỉ chốt nguyên tắc, UI và nguồn chưa sẵn sàng không kích hoạt.

**Chặng 175:** DEC-175-001–003 mở FT-REPORT-037–040 trên nguồn chứng từ/ledger canonical, dùng chung Report Viewer Admin, theo BR-RGOODS-009–012 và ADR 0010/0019. Thiếu giá vốn ghi N/A; khác đơn vị không cộng. Kế hoạch và bằng chứng kỹ thuật không thay nghiệm thu chủ dự án.
