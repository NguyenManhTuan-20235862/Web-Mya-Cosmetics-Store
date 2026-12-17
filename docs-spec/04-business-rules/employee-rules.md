# BR-EMP — Hợp đồng Nhân viên, tài khoản và quyền

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Functional Baseline v1.0 giới hạn; các mục ghi PROPOSED/PENDING chưa được coi là hợp đồng triển khai đầy đủ.

| ID | Quy tắc | Trace EMP-D |
|---|---|---|
| BR-EMP-001 | Một Employee ID bất biến, mã hiển thị duy nhất, tên bắt buộc nhưng không duy nhất, không xóa vĩnh viễn. | 11–16,40,56 |
| BR-EMP-002 | Nhân viên có hoặc không tài khoản; tối đa một tài khoản liên kết; được cấp sau. Không tái sử dụng tài khoản người khác. | 17–19,41–42 |
| BR-EMP-003 | Username duy nhất không phân biệt hoa thường; không biến đổi mật khẩu. Mật khẩu tối thiểu 15 ký tự trong đăng nhập chỉ bằng mật khẩu, xác nhận khi tạo/reset/đổi. | 19–23,42–44 |
| BR-EMP-004 | Đăng nhập lần đầu hoặc sau reset phải đổi mật khẩu; không cho gọi nghiệp vụ trước khi hoàn thành. Admin không đọc được mật khẩu cũ; chỉ hash an toàn, không log/trả bí mật. | 20–24,45–47 |
| BR-EMP-005 | Reset bởi Admin thu hồi phiên cũ và bắt buộc đổi; tự đổi mật khẩu và xem tài khoản của chính mình. Giới hạn đăng nhập sai. | 24,45–48 |
| BR-EMP-006 | Chỉ Admin và Staff. Admin quản trị phạm vi đã duyệt, Staff mặc định không quyền nghiệp vụ, bật quyền riêng, không có custom role. | 25–30,49,54 |
| BR-EMP-007 | Không để hệ thống mất Admin hoạt động cuối cùng. Bảo vệ thao tác hạ vai trò, khóa hồ sơ/tài khoản; đề xuất kỹ thuật kiểm tra nguyên tử số Admin có thể đăng nhập (kể cả trường hợp đồng thời). | 31 |
| BR-EMP-008 | Kiểm tra role, quyền và trạng thái ở server mỗi yêu cầu; UI ẩn phần trái quyền, URL/API từ chối; đổi quyền hiệu lực yêu cầu tiếp theo, không cấp quyền mới ngầm. | 32,49–54 |
| BR-EMP-009 | Tách quyền xem giá bán, giá vốn, doanh thu, lợi nhuận, công nợ; export/print/API/chi tiết liên kết không được rò dữ liệu qua quyền khác. Tách xem, tạo, sửa, hủy, xuất, tài chính. | 29,52 |
| BR-EMP-010 | Chỉ Admin quản lý hồ sơ/tài khoản/quyền của người khác; Staff không tự đổi vai trò, trạng thái hay quyền. Self account không là quyền quản trị. | 30,48,53 |
| BR-EMP-011 | Một nguồn Employee ID; actor thực tế từ principal xác thực, người tạo chứng từ bất biến. Người thực hiện nghiệp vụ có thể khác actor và phải có quyền chọn. Không tin creator ID do client gửi. | 33–35,58 |
| BR-EMP-012 | Dropdown giao dịch mới chỉ active; nhân viên active không tài khoản được gán vai trò nghiệp vụ thích hợp, không thể đăng nhập/ghi actor. Lọc lịch sử có cả inactive và nhãn. Tên kèm mã. | 36–37,57–58 |
| BR-EMP-013 | Chứng từ lưu Employee ID và snapshot tên khi phát sinh; đổi tên/mã không đổi chứng từ cũ; lọc và thống kê bằng ID. Audit thao tác chỉnh sửa dùng actor thực tế, không giả danh assignee. | 34,40,56,60 |
| BR-EMP-014 | Ngừng hoạt động giữ lịch sử, khóa đăng nhập và thu hồi phiên; không được chọn cho giao dịch mới. Không tự hủy chứng từ cũ. Kích hoạt lại cùng ID, kiểm tra quyền trước khi đăng nhập. | 38–40,59 |
| BR-EMP-015 | Audit thay đổi hồ sơ/tài khoản, cấp/thu hồi quyền ghi actor, mục tiêu, thời gian, trước/sau, kết quả phù hợp; không lưu bí mật. | 40,47,55 |

## Phân định trách nhiệm và chuyển trạng thái

- Hồ sơ: ACTIVE ↔ INACTIVE; không DELETE. Tài khoản có thể chưa tồn tại. Với tài khoản tồn tại, quyền đăng nhập còn phụ thuộc trạng thái hồ sơ, khóa tài khoản và kiểm tra quyền khi kích hoạt lại. Không coi hồ sơ không tài khoản là Admin có thể đăng nhập.
- Actor là người xác thực thực hiện hành động (ví dụ Admin A tạo phiếu, chọn nhân viên B làm người bán). Creator=A bất biến; assignee=B; khi C sửa phiếu hợp lệ, actor audit=C. Không đổi creator sang B/C. Tự động hóa hệ thống nếu có cần principal hệ thống riêng, không gán giả cho một nhân viên (Technical Design).
- Trạng thái của assignee cũ không hồi tố thay đổi chứng từ. Quy tắc gán lại khi xử lý chứng từ cũ vẫn theo trạng thái và quyền của từng nghiệp vụ, không mở rộng quyền sửa chứng từ đã khóa.
- Phân quyền không làm thay đổi nghiệp vụ kho/tiền: không mở tính năng EXCLUDED hoặc Pending; không thay đổi mốc xuất kho Đã lấy hàng, không giữ/trừ tồn khi Đặt hàng; không giải quyết giùm COD/hoàn tiền.

## PROPOSED — kỹ thuật chưa phê duyệt riêng

Hash ưu tiên Argon2id với tham số theo hạ tầng, salt riêng và nâng cấp hash; giới hạn độ dài tối đa ít nhất 64 ký tự, không cắt ngầm, kiểm tra mật khẩu phổ biến/rò rỉ không gửi mật khẩu thuần ra ngoài. Username chuẩn hóa nhất quán, reject khoảng trắng không hợp lệ, unique constraint trên giá trị chuẩn hóa. Rate limiting theo tài khoản và nguồn, tránh lockout dễ bị lạm dụng; phản hồi đăng nhập chung không tiết lộ tài khoản tồn tại. Reset mật khẩu qua kênh an toàn, không gửi/log mật khẩu; chỉ chuyển giao mật khẩu ban đầu một lần. Chống session fixation/CSRF, quản lý cookie/token, invalidation tập trung; tự đổi mật khẩu đề xuất thu hồi phiên khác, xác minh mật khẩu hiện tại. Không lấy các quy tắc storefront làm mặc định cho hệ thống quản trị. Cơ chế MFA, khôi phục Admin, chính sách phiên, rate limits cụ thể, quy tắc xác nhận quyền khi kích hoạt và kiểm thử bảo mật còn Pending. [Danh mục quyền sơ bộ](../07-management/employee-permission-catalog-v0.1.md).

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Sổ quỹ dùng chung Employee Selector, actor bất biến, assignee hoạt động và historical filter gồm inactive. Admin-only quản lý quỹ/tài khoản/loại/số dư khởi tạo; các quyền thao tác tiền tách riêng. Không mở HR/tính lương; chi lương chỉ là voucher thủ công. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).
