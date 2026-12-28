# Feature inventory — Báo cáo bán hàng

| ID | Feature | Trace RSALES-D |
|---|---|---|
| FT-REPORT-010 | Scope, điều hướng, state | 001–015,096,099–100 |
| FT-REPORT-011 | Bộ lọc và basis | 016–028 |
| FT-REPORT-012 | Thời gian / doanh thu | 029–045 |
| FT-REPORT-013 | Drill-down và liên kết | 038–040 |
| FT-REPORT-014 | Lợi nhuận gộp | 046–056 |
| FT-REPORT-015 | Giảm giá hóa đơn | 057–063 |
| FT-REPORT-016 | Trả hàng | 064–072 |
| FT-REPORT-017 | Nhân viên | 073–082 |
| FT-REPORT-018 | Xuất, in và snapshot | 083–089,095 |
| FT-REPORT-019 | RBAC, audit và dependency | 090–100 |
| FT-COMMON-006 | Report Chart | 012,029–032,056,063,071,081,087 |

Nguồn chi tiết: [SCR-REPORT-002](../../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md). Không mở gate Pending.

**Chặng 175:** DEC-175-001/002 mở FT-REPORT-015 (Giảm giá hóa đơn) và FT-REPORT-017 (Nhân viên) trong Report Viewer Admin. Dùng BR-RSALES-006/008 và nguồn lịch sử đã xác minh; N/A khi thiếu, không kích hoạt các gate ngoài phạm vi.
