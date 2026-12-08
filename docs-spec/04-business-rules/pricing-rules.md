# Quy tắc Thiết lập giá — chỉ mục nguồn chuẩn v1.0.1

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Nguồn: [SCR-PRICE-001](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md), mục 4, 5, 11–12. BR-PRICE-001–025 và D01–D55; D54 là quyết định hoãn. Không định nghĩa lại quy tắc.

Tham chiếu [Product](product-rules.md), [Inventory](inventory-rules.md), [Doanh thu](revenue-rules.md), [Dependency Register](../07-management/dependency-register.md). Giá chung dùng một nguồn dữ liệu, giá phụ snapshot, tồn vật lý theo SKU, giá vốn/nhập cuối do module nguồn cung cấp.


## Hiệu chỉnh v1.0.1
CUS-D02–04 supersede PRICE-D31 và phần nhóm khách trong D33. Phạm vi chỉ còn thời gian, trạng thái và người tạo (nếu có), không giới hạn nhóm khách. Các quy tắc giá khác giữ nguyên. [BR-CUS](customer-rules.md).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.
