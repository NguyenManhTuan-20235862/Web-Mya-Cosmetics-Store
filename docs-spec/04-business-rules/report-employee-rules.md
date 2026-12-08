# Business Rules — Báo cáo nhân viên

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Quyết định REMP-D | Hợp đồng |
|---|---|---|
| BR-REMP-001 | 001–018 | Phạm vi read-only, mode, kỳ VN, filter, basis giao dịch; không kênh bán/HR. |
| BR-REMP-002 | 019–027 | Seller ID bất biến, actor khác seller/receiver/collector, trả theo seller gốc, tên trùng không gộp, thiếu ID không tự gán; hồi tố Pending. |
| BR-REMP-003 | 022,024,028–030 | Trả theo kỳ trả; sự kiện hợp lệ; loại đặt, tạm, hủy; dedup; return-only giữ. |
| BR-REMP-004 | 031–037 | Top10 net giảm dần, tie ổn định, âm/0 thật; tổng toàn tập; đếm seller ID. |
| BR-REMP-005 | 038–043 | Doanh thu hàng sau giảm, loại phí ship thu hộ; trả âm; net = bán + trả âm; không đếm payment; đổi hàng tách, gate còn mở. |
| BR-REMP-006 | 044–046 | Drilldown đúng dòng cha, link theo quyền, mẫu UI Pending. |
| BR-REMP-007 | 047–053 | Giá vốn lịch sử, giá vốn ròng = xuất − hoàn nhập hợp lệ; LN gộp = net − cost; thiếu cost N/A; không dùng chi phí vận hành. |
| BR-REMP-008 | 051–055 | Tỷ suất khi net dương và đủ cost, tổng từ tổng giá trị; Top10 LN có dấu; UI Pending. |
| BR-REMP-009 | 056–063 | Seller × SKU × ĐVT; lượng thuần, phân bổ giảm giá lịch sử, không cộng đơn vị không tương thích, đối soát tổng; UI Pending. |
| BR-REMP-010 | 064–068 | Xuất ở report mode, toàn tập chi tiết, PDF/Excel/in cùng snapshot, Excel numeric và metadata. |
| BR-REMP-011 | 069–076 | Scope backend trước aggregate/export, field RBAC, audit, dedup export; 0 khác N/A; không ghi nguồn/đóng gate. |

[Spec](../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) · [BR-RSALES](report-sales-rules.md) · [BR-RGOODS](report-goods-rules.md) · [BR-RCUST](report-customer-rules.md) · [BR-REV](revenue-rules.md). Không thay hợp đồng nguồn.
