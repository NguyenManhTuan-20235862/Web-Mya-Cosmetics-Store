# Business Rules — Báo cáo bán hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Nhóm | Trace RSALES-D | Quy tắc |
|---|---|---|---|
| BR-RSALES-001 | Scope | 001–015,099–100 | Chỉ đọc; 5 mối quan tâm/2 mode, no channel/ads/chart export; bảng giá chưa kích hoạt. |
| BR-RSALES-002 | Kỳ và bộ lọc | 016–028 | Tuần thứ Hai–Chủ nhật, ngày local, không tương lai; OR trong nhóm AND giữa nhóm; basis rõ theo mode. |
| BR-RSALES-003 | Doanh thu | 034–037,041–045 | BR-REV chuẩn cho thực thu; sale basis là giá trị giao dịch riêng; giá trị trả âm; tổng toàn bộ scope; không nhân payment. |
| BR-RSALES-004 | Chi tiết và snapshot | 038–040,087–089 | Chi tiết đóng góp đúng tổng, nhiều nhóm mở, link kiểm quyền; chart/report/print/export chung dữ liệu. |
| BR-RSALES-005 | Giá vốn và lợi nhuận | 046–056 | Match cost lịch sử với giao dịch; hoàn nhập hợp lệ; thiếu N/A; gross margin khi net dương; không lấy toàn chi phí. |
| BR-RSALES-006 | Giảm giá | 057–063 | Snapshot giảm dòng + giảm toàn đơn không trùng; không tự lấy chênh bảng giá; loại chiết khấu thanh toán; tỷ số mẫu số 0 N/A. |
| BR-RSALES-007 | Trả hàng | 064–072 | Chỉ trả khách; tách giá trị, phí, hoàn thực tế; loại hủy hiện hành, dedup, không gộp đơn vị sai; hàng đổi gate. |
| BR-RSALES-008 | Nhân viên | 073–082 | Nhóm ID người bán gốc, không theo collector; trả gắn seller nếu có; receiver riêng; inactive giữ; unique invoice trong kỳ. |
| BR-RSALES-009 | Xuất | 083–089,095 | Report mode only; tất cả kết quả gồm chi tiết, numeric Excel; PDF/in snapshot; no duplicate request. |
| BR-RSALES-010 | Quyền | 090–094 | Tách quyền xem, doanh thu, cost, lợi nhuận, scope nhân viên, in/xuất; backend enforce, audit export. |
| BR-RSALES-011 | Thiếu dữ liệu | 051,053,096–098 | 0 khác N/A; source gate chưa đủ không trình bày như hoàn chỉnh; lỗi không dùng dữ liệu cũ dưới nhãn mới. |
| BR-RSALES-012 | Tính toàn vẹn | 014,089,099–100 | Không sửa nguồn, không tạo hồ sơ báo cáo hoặc bật tính năng đã loại/Pending. |

[BR-REV](revenue-rules.md) · [BR-REPORT](report-daily-rules.md) · [Hợp đồng nguồn](../07-management/integrations/report-sales-integration-register.md).
