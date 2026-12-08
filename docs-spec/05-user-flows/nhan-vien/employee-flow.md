# Luồng Nhân viên

| Luồng | Hành động và kết quả |
|---|---|
| F-EMP-01 | Admin mở danh sách → tìm/lọc → mở chi tiết inline → Chỉnh sửa → validate → Lưu; lỗi giữ dữ liệu form, không ghi một phần. |
| F-EMP-02 | + Nhân viên → điền tên/mã và tùy chọn → bỏ tạo account → Lưu → active, không đăng nhập, có thể gán nghiệp vụ. |
| F-EMP-03 | Tạo/cấp account → kiểm tra unique username và password → chọn role → Lưu → Staff mặc định không quyền → login lần đầu chỉ đổi mật khẩu → đăng nhập nghiệp vụ theo quyền. |
| F-EMP-04 | Admin chọn Staff → Phân quyền → tick/bỏ → Lưu → audit → request kế tiếp áp dụng; Bỏ qua không đổi. |
| F-EMP-05 | Admin reset → xác nhận mật khẩu ban đầu mới → hash, force change, revoke phiên → nhân viên đổi trước khi vào nghiệp vụ. |
| F-EMP-06 | Self account → tự đổi mật khẩu → xác minh theo cơ chế đã thiết kế; không cho tự đổi quyền hoặc trạng thái. |
| F-EMP-07 | Ngừng hoạt động → xác nhận → guard Admin cuối → inactive/revoke → lịch sử vẫn còn; kích hoạt lại → review quyền → active, không tự tăng quyền. |
| F-EMP-08 | Người dùng A tạo chứng từ → server ghi creator A → chọn assignee B active (có thể accountless) → lưu ID+snapshot → sau này B nghỉ/đổi tên, báo cáo lọc theo ID vẫn truy được. |

Các luồng là thiết kế, chưa chạy thực tế. [Screen](../../02-screen-specs/nhan-vien/SCR-EMP-001.md).
