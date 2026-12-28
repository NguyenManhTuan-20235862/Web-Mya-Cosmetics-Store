# Feature Inventory Nhà cung cấp v1.0

| ID | Tính năng | BR | Trạng thái |
|---|---|---|---|
| FT-SUP-001 | Danh sách, phân trang, tổng | SUP-R01/03/04/33 | Baseline logic; nguồn tổng Pending |
| FT-SUP-002 | Tìm kiếm và bộ lọc | SUP-R02–05 | Baseline |
| FT-SUP-003 | Cấu hình cột, lựa chọn và xuất | SUP-R06/08/09 | Baseline; RBAC/mẫu phụ thuộc |
| FT-SUP-004 | Chi tiết inline, tab Thông tin | SUP-R07/10/16 | Baseline; xóa/trạng thái deferred |
| FT-SUP-005 | Lịch sử nhập/trả | SUP-R07/30/31 | Nguồn phiếu Pending |
| FT-SUP-006 | Tạo/sửa NCC | SUP-R11–17/27 | Baseline; contract Nhập hàng Pending |
| FT-SUP-007 | Nhóm NCC | SUP-R05/26 | Baseline; quản lý nhóm chi tiết Pending |
| FT-SUP-008 | Import NCC | SUP-R28/29 | Baseline giới hạn; mẫu/identity Pending |
| FT-SUP-009 | Sổ công nợ, lọc giao dịch | SUP-R22/23/25/32 | Baseline logic; ledger Pending |
| FT-SUP-010 | Thanh toán công nợ | SUP-R18/19/24 | Blocked Sổ quỹ/RBAC |
| FT-SUP-011 | Điều chỉnh công nợ | SUP-R20/22/24 | Blocked ledger/RBAC; nhánh nợ âm Pending |
| FT-SUP-012 | Chiết khấu thanh toán | SUP-R21/22/24 | Blocked ledger/RBAC/cap |
| FT-SUP-013 | Xuất công nợ, thao tác xóa/trạng thái, icon | SUP-R10 | Deferred/Pending |

Chi tiết: [Danh sách](../../../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md), [modal](../../../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md), [BR](../../../04-business-rules/supplier-rules.md), [AC/TC](../../../06-testing/mua-hang/nha-cung-cap/supplier-ac-tc.md). Tái sử dụng [Date Filter](../../common/FT-COMMON-001-date-filter.md) về cơ chế khoảng ngày (không đổi ý nghĩa kỳ mua), [Column Settings](../../common/FT-COMMON-002-column-settings.md), [Export](../../common/FT-COMMON-003-export-data.md). Không đặt mã quyền chính thức.

**Chặng 177:** DEC-177-001 mở nhập Excel NCC chỉ thêm mới, toàn bộ lỗi chặn ghi; cột công nợ không làm thay đổi nợ, ADR 0026.
