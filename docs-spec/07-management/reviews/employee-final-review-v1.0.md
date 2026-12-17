# Final Review — Nhân viên v1.0 giới hạn

Ngày 04/12/2026. 60/60 quyết định xác nhận; 1 màn quản trị chính + điểm vào self-account; 8 feature; 15 BR; 38 cặp AC/TC thiết kế chưa chạy. Không có ảnh tham chiếu; thiết kế dựa yêu cầu và xác nhận của người dùng.

## Kết quả

| Hạng mục | Trạng thái |
|---|---|
| Hồ sơ, danh sách, inline, lọc | Baseline |
| Cấp tài khoản, reset, self-change | Baseline nguyên tắc; auth Technical Design Pending |
| Admin/Staff, deny-by-default, last Admin, kiểm tra server | Baseline nguyên tắc |
| Quyền tài chính tách riêng | Baseline nguyên tắc; ma trận chi tiết Pending |
| Dropdown liên module, actor/assignee, snapshot | Baseline hợp đồng |
| Vô hiệu hóa/kích hoạt, audit | Baseline nguyên tắc; migration/session design Pending |
| Lương, chấm công, HR, import/export nhân viên | EXCLUDED |

## Đồng bộ dự án

Các quy tắc nhân viên dùng chung được đặt tại FT-COMMON-004 và BR-EMP. Dashboard, Hàng hóa, Mua hàng, Đơn hàng, Khách hàng liên kết hợp đồng này. Nguồn Employee ID và màn hồ sơ đã chốt; phân quyền cụ thể, migration, guard chứng từ, actor hệ thống vẫn mở. Không xóa hồ sơ cũ hoặc viết lại chứng từ. Không thay đổi nghiệp vụ kho, tiền, scope đã duyệt; RET-002 vẫn Draft v0.2; nhóm khách, QR/chiết khấu thanh toán khách, đối tác giao hàng vẫn loại. Sổ quỹ, Báo cáo, Bán hàng, Thiết lập chưa hoàn tất nên không tuyên bố ma trận quyền toàn hệ thống đã chốt. D43 thay mức 8 ký tự cũ; các đề xuất kỹ thuật được ghi riêng chưa phê duyệt riêng.

## Điều kiện trước triển khai

Hoàn tất chính sách xác thực/session/MFA, mapping RBAC API/field/state, last-admin atomic guard, migration employee IDs/username và lịch sử, kiểm thử security, dữ liệu cá nhân/retention. Các dependency tài chính tiếp tục ở Sổ quỹ. Không production-ready. Không chạy test ứng dụng và không chỉnh mã nguồn.

[Screen](../../02-screen-specs/nhan-vien/SCR-EMP-001.md) · [Quyết định](../decisions/employee-decisions-v1.0.md) · [Catalog quyền sơ bộ](../employee-permission-catalog-v0.1.md) · [AC/TC](../../06-testing/nhan-vien/employee-ac-tc.md) · [Dependency](../dependency-register.md).

Tiếp theo: Sổ quỹ.
