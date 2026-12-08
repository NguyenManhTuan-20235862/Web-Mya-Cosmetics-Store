# Quy tắc hàng hóa — chỉ mục nguồn chuẩn

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


PRD-BR-01–37: [SCR-PRODUCT-001](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), mục 7, 16.1 và 17.6; không sao chép lại để tránh lệch nguồn. Các công thức, phạm vi và dependency hiện hành ở mục 17–18.

[Inventory](inventory-rules.md) sở hữu số lượng và giá vốn; [Stocktake](stocktake-rules.md) sở hữu chứng từ kiểm kho. Không đồng nhất đơn vị quy đổi với SKU vật lý.

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.
