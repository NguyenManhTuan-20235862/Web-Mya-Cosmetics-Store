# Business rules — Báo cáo nhà cung cấp

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | RSUP-D | Hợp đồng |
|---|---|---|
| BR-RSUP-001 | 001–009 | Read-only, 3 mối quan tâm, không chi nhánh/nhóm NCC filter; chỉ UI nhập hàng chốt. |
| BR-RSUP-002 | 010–018 | Tuần VN, khoảng nửa mở, filter NCC ID OR và các chiều AND; inactive có lịch sử. |
| BR-RSUP-003 | 019–024 | Top10 theo nhập thuần, sort ổn định, âm/0 hợp lệ, tooltip chính xác và cùng tập. |
| BR-RSUP-004 | 025–027 | 5 cột, distinct NCC và tổng toàn tập, drilldown theo quyền, bố cục Pending. |
| BR-RSUP-005 | 028–032 | Nhập hoàn thành sau giảm, trả hoàn thành, ghi nhận kỳ riêng, trả dương; loại tạm/hủy, reversal theo nguồn. |
| BR-RSUP-006 | 033–036 | Không dùng thực chi/cấn/chiết khấu hay cost hiện tại; dedup theo chứng từ, thiếu snapshot N/A. |
| BR-RSUP-007 | 037–042 | Ledger signed; đầu kỳ + tăng − giảm = cuối kỳ; −R + F = −O, không cộng trùng allocations. |
| BR-RSUP-008 | 043–045 | Giữ inactive có số dư; gate âm/ứng trước/hoàn thiếu/reversal chưa mở. |
| BR-RSUP-009 | 046–054 | NCC × SKU × unit theo snapshot; giá trị sau phân bổ, SL ròng, factor lịch sử, không cộng khác đơn vị. |
| BR-RSUP-010 | 055–063 | Snapshot, hướng dọc/ngang, export toàn tập, số/text đúng kiểu, chống formula injection, state riêng. |
| BR-RSUP-011 | 064–072 | RBAC backend, audit, không ghi nguồn, test thiết kế, technical gates Pending. |

[Integration](../07-management/integrations/report-supplier-integration-register.md). Không thay baseline nguồn.
