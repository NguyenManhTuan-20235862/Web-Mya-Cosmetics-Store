# SCR-EMP-001 — Quản lý nhân viên

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Module:** MOD-EMPLOYEE · **Phiên bản:** Functional Baseline v1.0 giới hạn · **Ngày:** 04/12/2026 · **Nguồn:** 60 quyết định xác nhận, không có ảnh tham chiếu. Không production-ready.

## 1. Mục tiêu và phạm vi

Một màn quản trị đơn giản phục vụ nhận diện nhân viên, tài khoản, quyền, người tạo/người thực hiện và bộ lọc trên toàn hệ thống. Không làm chấm công, tính lương, hoa hồng, ca làm, nghỉ phép, phòng ban, chức vụ phức tạp, hợp đồng, KPI/xếp hạng nhân viên, import/export hồ sơ hàng loạt, CCCD, MST cá nhân, bảo hiểm, tài khoản nhận lương. Không custom role. Trang tài khoản cá nhân là điểm vào qua tài khoản hiện có, không thêm menu Nhân sự độc lập; bố cục route cụ thể Pending.

## 2. Danh sách và hành vi

Header Nhân viên, nút + Nhân viên (Admin), ô tìm kiếm, cấu hình cột, bộ lọc Vai trò và Trạng thái. Mặc định trạng thái Đang hoạt động, vai trò Tất cả, mới tạo trước, 20 dòng; tùy chọn 10/20/50/100. Tìm mã/tên/điện thoại/username. Các bộ lọc kết hợp AND; trong tìm kiếm nhanh đề xuất OR, hỗ trợ không dấu, hoa thường; reset trang khi đổi lọc. Trùng thời gian dùng ID làm tie-break (đề xuất). Vai trò gồm Admin, Staff; đề xuất thêm Không có tài khoản để lọc hồ sơ accountless. Không cấp vai trò đăng nhập giả cho hồ sơ chưa có account. Cột không có giá trị hiện Chưa có hoặc Không có tài khoản. Khi không kết quả, hiển thị trạng thái rỗng và cho đổi lọc. Loading, lỗi, retry, mất quyền là trạng thái riêng; không coi lỗi là danh sách rỗng.

| Cột | Mặc định | Nguồn |
|---|---|---|
| Mã nhân viên | Có | employee.code |
| Họ tên | Có | employee.name |
| Điện thoại | Có | employee.phone |
| Tên đăng nhập | Có | account.username (nếu có) |
| Vai trò | Có | account.role |
| Trạng thái | Có | employee.status |
| Email | Không | employee.email |
| Giới tính | Không | employee.gender |
| Ngày sinh | Không | employee.dob |
| Địa chỉ | Không | employee.address |
| Ngày tạo | Không | employee.createdAt |
| Người tạo | Không | actor snapshot/ID |
| Ghi chú | Không | employee.note |

Cấu hình riêng tài khoản theo [FT-COMMON-002](../../03-feature-specs/common/FT-COMMON-002-column-settings.md), giữ ít nhất 1 cột được phép; khôi phục mặc định. Chi tiết inline dưới hàng chọn; đề xuất chỉ mở một hàng; không tạo route bắt buộc. Không có chọn hàng loạt/xóa vĩnh viễn/export/import hồ sơ nhân viên.

## 3. Form tạo / chỉnh sửa / cấp tài khoản

| Trường | Quy tắc |
|---|---|
| Họ tên | Bắt buộc, trim; không chấp nhận chỉ khoảng trắng; tên có thể trùng |
| Mã NV | Duy nhất; trống thì sinh tự động; có thể sửa theo quyền, ID không đổi |
| Điện thoại | Tùy chọn, lưu chuỗi (giữ 0 đầu) |
| Email | Tùy chọn; validate định dạng nếu nhập (đề xuất) |
| Ngày sinh, giới tính | Tùy chọn; không khai báo được; đề xuất ngày sinh không tương lai |
| Địa chỉ, ghi chú | Tùy chọn; text an toàn |
| Avatar | Một ảnh ≤2MB; đề xuất JPG/PNG/WebP, kiểm tra MIME thật |
| Tạo tài khoản | Checkbox, mặc định bật như mockup; có thể bỏ chọn |
| Username | Bắt buộc nếu cấp account, duy nhất không phân biệt hoa thường |
| Mật khẩu ban đầu + xác nhận | Bắt buộc nếu cấp account; tối thiểu 15 ký tự nếu password-only; hiện/ẩn, xác nhận khớp; không hiện lại giá trị đã lưu |
| Vai trò | Admin/Staff, mặc định Staff nếu cấp account |
| Trạng thái | Active khi tạo; creator/time tự ghi |

Bỏ chọn tạo tài khoản: ẩn và không ghi các trường credential/role. Khi chỉnh sửa hồ sơ không hiện mật khẩu, cấp tài khoản sau qua thao tác riêng chỉ khi chưa có. Đề xuất tạo hồ sơ + account nguyên tử khi chọn cả hai; lỗi giữ form và không tạo bản ghi mồ côi; không trùng khi bấm Lưu hai lần. Validation client/server. Lưu thành công đóng dialog, cập nhật danh sách; Bỏ qua không ghi, cảnh báo thay đổi chưa lưu (đề xuất UI). Không chỉnh sửa actor/createdAt. Danh tính nhân viên khác tài khoản khách hàng storefront.

## 4. Chi tiết inline

Ảnh, tên, mã, trạng thái; điện thoại, email, giới tính, ngày sinh, username/role nếu có, người/ngày tạo, địa chỉ, ghi chú. Các nút Chỉnh sửa, Cấp tài khoản (chưa có), Đặt lại mật khẩu (đã có), Phân quyền (Staff có account), Ngừng hoạt động/Kích hoạt lại. Admin thao tác; không xuất password/hash/token, không có tab HR. Nút không áp dụng cho trạng thái hiện tại không được gọi qua API để vượt guard. Với Admin, quyền toàn bộ trong phạm vi đã triển khai; không có checklist cấp quyền Staff cho Admin. Không có nút Xóa.

## 5. Tài khoản và bảo mật

Admin tạo/reset mật khẩu; lần đầu hoặc reset buộc đổi trước nghiệp vụ. Khi reset thu hồi tất cả phiên cũ. Tự đổi mật khẩu từ tài khoản cá nhân, đề xuất yêu cầu mật khẩu hiện tại, mật khẩu mới và xác nhận; không cho tự đổi role/status/permission. Không hiển thị mật khẩu/hash ngay cả Admin. Thông báo lỗi chung phù hợp, rate-limit đăng nhập sai; cấu hình phiên/MFA/cơ chế reset cụ thể Pending. Chi tiết BR-EMP-002–005. Không tự mở các quyền mới. Không gửi thông tin nhạy cảm qua danh sách hoặc nhật ký.

## 6. Popup phân quyền Staff

Hiển thị nhóm theo module; từng checkbox quyền xem/tạo/sửa/hủy/xuất và quyền tài chính cụ thể. Chọn tất cả/bỏ tất cả trong các quyền có thể cấp hiện tại; không bao gồm Pending/EXCLUDED, không bao gồm quyền Admin-only. Lưu kiểm tra actor Admin, mục tiêu Staff, trạng thái và danh sách mã hợp lệ; ghi audit trước/sau. Bỏ qua không cập nhật. Staff mới danh sách quyền trống; chỉ self-account/đổi mật khẩu/đăng xuất cần thiết vẫn được dùng. Khi thu hồi, request tiếp theo phải bị từ chối; ẩn menu không thay thế server. Các quyền cần đồng thời quyền xem đối tượng hoặc trường nhạy cảm; không tự mở rộng quyền do phụ thuộc (đề xuất kỹ thuật). Xem [catalog sơ bộ](../../07-management/employee-permission-catalog-v0.1.md); chưa chốt toàn bộ mã quyền/ma trận.

## 7. Ngừng hoạt động / kích hoạt lại

Ngừng hoạt động xác nhận trước, cảnh báo khóa đăng nhập, thu hồi phiên, không chọn trong chứng từ mới, giữ lịch sử. Guard không được làm mất Admin hoạt động có thể đăng nhập cuối cùng, kể cả hạ vai trò. Kích hoạt lại cùng ID, kiểm tra vai trò/quyền trước khi cho đăng nhập; không cấp quyền mới ngầm. Với hồ sơ không tài khoản thì chỉ hoạt động để gán nghiệp vụ. Đề xuất lưu dấu vết kích hoạt lại và người kiểm tra, cơ chế UI gate cụ thể Pending. Không hủy đơn, phiếu thu, vận đơn hay dữ liệu tài chính/kho khi đổi trạng thái.

## 8. Dropdown và hợp đồng liên module

Giao dịch: danh sách active, tìm theo tên/mã, hiện tên + mã, một người cho mỗi trường nếu module không quy định khác; có quyền chọn mới cho đổi người mặc định. Bộ lọc lịch sử: active và inactive, nhãn Ngừng hoạt động, hỗ trợ nhiều lựa chọn tại các màn đã chốt multi-select; query theo ID. Không ép đổi người thực hiện cũ vì đã nghỉ. Creator do server lấy từ account xác thực và liên kết employee; không thể chọn creator bằng dropdown ghi chứng từ. Lưu snapshot tên cùng ID ở lần tạo/gán tương ứng; lịch sử không viết lại khi đổi tên/mã. Dashboard và chứng từ dùng cùng nguồn; có phân quyền khi mở chi tiết từ liên kết. Xem [hợp đồng dùng chung](../../03-feature-specs/common/FT-COMMON-004-employee-selector.md).

## 9. Quyền và xử lý lỗi

Admin-only quản trị hồ sơ/tài khoản/quyền. Mọi yêu cầu backend kiểm tra trạng thái phiên, forced change, role và permission; không tin ID hoặc quyền client gửi. Chặn vượt quyền trực tiếp URL/API, không rò qua response/export/totals. Lỗi trùng mã/username, thiếu tên, mật khẩu ngắn hoặc xác nhận sai, ảnh quá cỡ, trạng thái stale, last Admin, mất quyền và lỗi lưu đều không tạo thay đổi ngoài ý muốn. Giá trị/giới hạn chưa chốt cụ thể nằm ở Technical Design; không tạo nghiệp vụ mới từ catalog sơ bộ.

## 10. Trace, nghiệm thu và Pending

[60 quyết định](../../07-management/decisions/employee-decisions-v1.0.md) · [8 feature](../../03-feature-specs/nhan-vien/employee-features.md) · [15 BR](../../04-business-rules/employee-rules.md) · [Flow](../../05-user-flows/nhan-vien/employee-flow.md) · [AC/TC](../../06-testing/nhan-vien/employee-ac-tc.md) · [Dependency](../../07-management/dependency-register.md) · [Review](../../07-management/reviews/employee-final-review-v1.0.md).

Pending: catalog quyền đầy đủ (Sổ quỹ/Báo cáo/Bán hàng/Thiết lập), mapping endpoint/field/state, chính sách MFA/session/rate limiting/khôi phục Admin, thiết kế reactivation gate, migration tên/ID và quyền cũ, dữ liệu PII và retention, API/transactions/audit, thực thi và kiểm thử. Không dùng phần Pending để mở chức năng chưa duyệt.
