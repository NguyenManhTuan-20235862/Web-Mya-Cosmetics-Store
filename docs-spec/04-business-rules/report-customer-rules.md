# Business Rules — Báo cáo khách hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Quyết định | Hợp đồng |
|---|---|---|
| BR-RCUST-001 | 001–024 | Mode, phạm vi, ngày VN và filter hợp lệ; không nhóm khách. |
| BR-RCUST-002 | 025–034 | Customer ID, khách lẻ một bucket, inactive/return-only giữ lịch sử. |
| BR-RCUST-003 | 035–044 | Top10 theo DT thuần, tie ổn định, 0/âm hợp lệ; không pad. |
| BR-RCUST-004 | 045–055 | 5 cột, tổng toàn tập, trả dương, link theo quyền; không link khách lẻ giả. |
| BR-RCUST-005 | 056–060 | Ngày giao dịch hợp lệ, không phiếu đặt/hủy/chưa đủ điều kiện, snapshot lịch sử; khác thực thu. |
| BR-RCUST-006 | 061–065 | DT thuần = bán − độ lớn trả; loại ship thu hộ; đổi hàng tách; đối soát cùng basis. |
| BR-RCUST-007 | 066–075 | Cost lịch sử, hoàn nhập hợp lệ, lợi nhuận gộp, tỷ suất khi DT dương; thiếu cost N/A. |
| BR-RCUST-008 | 076–081 | Ledger duy nhất, nợ đầu trước kỳ, cuối = đầu + tăng − giảm. |
| BR-RCUST-009 | 082–090 | Không đếm trùng payment/alloc, giữ dấu, chứng từ đảo/điều chỉnh, cọc theo nguồn, read-only. |
| BR-RCUST-010 | 091–100 | Customer × SKU × ĐVT; lượng ròng, factor lịch sử, không cộng khác loại; đối soát theo khách. |
| BR-RCUST-011 | 101–107 | Export toàn tập/snapshot; Excel số; viewer chung. |
| BR-RCUST-012 | 108–115 | RBAC backend theo trường, audit, state phân biệt, không mutation nguồn. |

Không thay hợp đồng nguồn; [Integration](../07-management/integrations/report-customer-integration-register.md).
