# BR-ACT — Hoạt động gần đây

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.



| Mã | Quy tắc |
|---|---|
| BR-ACT-001 | Tối đa 18 hoạt động |
| BR-ACT-002 | 14 hoạt động ban đầu trên viewport Desktop chuẩn khi nội dung cho phép |
| BR-ACT-003 | Cuộn để xem các hoạt động còn lại |
| BR-ACT-004 | Mới nhất nằm trên cùng |
| BR-ACT-005 | Tự động cập nhật |
| BR-ACT-006 | Tên nhân viên và hành động chính nổi bật |
| BR-ACT-007 | Tên mở thông tin nhân viên |
| BR-ACT-008 | Hành động mở giao dịch liên quan |
| BR-ACT-009 | Kiểm tra quyền mở chi tiết |
| BR-ACT-010 | Chỉ ghi nhận nghiệp vụ thành công |
| BR-ACT-011 | Không ghi trùng sự kiện |
| BR-ACT-012 | Tìm kiếm, lọc và xem màn hình không tạo hoạt động |
| BR-ACT-013 | Giới hạn 18 áp dụng cho Dashboard |
| BR-ACT-014 | Giữ định dạng thời gian tương đối đã quan sát, ví dụ 92 phút trước, một giờ trước, 2 giờ trước. Ngưỡng chuyển đổi chờ DEP-DASH-010 |
| BR-ACT-015 | Cập nhật không làm gián đoạn cuộn |

## Liên kết Kiểm kho
- Cân bằng thủ công thành công: ACT-009. Điều chỉnh trực tiếp từ Hàng hóa tạo phiếu tự động: ACT-010, chỉ một hoạt động chính cho cùng giao dịch, không thêm ACT-009 trùng. Audit nội bộ vẫn giữ đầy đủ sự kiện thành phần. Chỉ phát sau thành công. Chi tiết danh mục sự kiện khác chờ DEP-IC-011 và DEP-DASH-010.

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.
