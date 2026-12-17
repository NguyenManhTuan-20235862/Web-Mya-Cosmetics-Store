# Quyết định Nhân viên v1.0 — 04/12/2026

Nguồn: 60 đề xuất thiết kế trong trao đổi, chủ dự án xác nhận toàn bộ. Không có ảnh KiotViet; đây là thiết kế mới theo nhu cầu shop. D43 thay mức 8 ký tự nêu trước đó.

| ID | Quyết định | Trạng thái |
|---|---|---|
| EMP-D01 | Một màn hình quản lý nhân viên. | CONFIRMED |
| EMP-D02 | Không tính lương, chấm công, hoa hồng hoặc ca làm việc. | CONFIRMED |
| EMP-D03 | Không quản lý phòng ban hoặc hợp đồng lao động. | CONFIRMED |
| EMP-D04 | Tìm kiếm mã, tên, số điện thoại và tên đăng nhập. | CONFIRMED |
| EMP-D05 | Lọc vai trò và trạng thái. | CONFIRMED |
| EMP-D06 | Mặc định nhân viên đang hoạt động. | CONFIRMED |
| EMP-D07 | Phân trang 10/20/50/100, mặc định 20. | CONFIRMED |
| EMP-D08 | Sắp xếp mới nhất trước. | CONFIRMED |
| EMP-D09 | Cấu hình cột riêng theo tài khoản. | CONFIRMED |
| EMP-D10 | Chi tiết inline dưới dòng được chọn. | CONFIRMED |
| EMP-D11 | Mã nhân viên duy nhất; tự động nếu không nhập. | CONFIRMED |
| EMP-D12 | Tên bắt buộc; cho phép trùng tên. | CONFIRMED |
| EMP-D13 | Điện thoại, email, giới tính, ngày sinh, địa chỉ tùy chọn. | CONFIRMED |
| EMP-D14 | Một ảnh đại diện tối đa 2MB. | CONFIRMED |
| EMP-D15 | Có ghi chú. | CONFIRMED |
| EMP-D16 | Nhân viên mới mặc định hoạt động. | CONFIRMED |
| EMP-D17 | Cho phép tạo hồ sơ có hoặc không có tài khoản. | CONFIRMED |
| EMP-D18 | Tối đa một tài khoản trên một nhân viên. | CONFIRMED |
| EMP-D19 | Tên đăng nhập duy nhất. | CONFIRMED |
| EMP-D20 | Admin tạo mật khẩu ban đầu. | CONFIRMED |
| EMP-D21 | Bắt buộc đổi mật khẩu khi đăng nhập lần đầu. | CONFIRMED |
| EMP-D22 | Admin đặt lại mật khẩu, không xem mật khẩu cũ. | CONFIRMED |
| EMP-D23 | Lưu hash mật khẩu an toàn, không plaintext. | CONFIRMED |
| EMP-D24 | Nhân viên tự đổi mật khẩu. | CONFIRMED |
| EMP-D25 | Chỉ hai vai trò Admin và Staff. | CONFIRMED |
| EMP-D26 | Admin có toàn quyền quản trị trong phạm vi đã triển khai. | CONFIRMED |
| EMP-D27 | Staff chỉ có quyền được cấp. | CONFIRMED |
| EMP-D28 | Cấp quyền riêng từng nhân viên. | CONFIRMED |
| EMP-D29 | Tách xem, tạo, sửa, hủy, xuất và tài chính. | CONFIRMED |
| EMP-D30 | Chỉ Admin quản lý tài khoản và cấp quyền người khác. | CONFIRMED |
| EMP-D31 | Không vô hiệu hóa hoặc hạ quyền Admin hoạt động cuối cùng. | CONFIRMED |
| EMP-D32 | Thực thi quyền cả giao diện và backend. | CONFIRMED |
| EMP-D33 | Một nguồn nhân viên chung toàn hệ thống. | CONFIRMED |
| EMP-D34 | Người tạo lấy tự động từ tài khoản đang đăng nhập. | CONFIRMED |
| EMP-D35 | Người bán/nhập/trả/giao được chọn theo quyền. | CONFIRMED |
| EMP-D36 | Giao dịch mới chỉ chọn nhân viên hoạt động. | CONFIRMED |
| EMP-D37 | Bộ lọc lịch sử bao gồm nhân viên ngừng hoạt động. | CONFIRMED |
| EMP-D38 | Ngừng hoạt động khóa đăng nhập và thu hồi phiên. | CONFIRMED |
| EMP-D39 | Kích hoạt lại giữ lịch sử. | CONFIRMED |
| EMP-D40 | Không xóa vĩnh viễn; định danh bất biến và audit. | CONFIRMED |
| EMP-D41 | Cấp tài khoản sau cho hồ sơ đã tồn tại. | CONFIRMED |
| EMP-D42 | Tên đăng nhập duy nhất không phân biệt hoa thường. | CONFIRMED |
| EMP-D43 | Mật khẩu tối thiểu 15 ký tự nếu đăng nhập chỉ bằng mật khẩu. | CONFIRMED |
| EMP-D44 | Hiện/ẩn mật khẩu khi nhập. | CONFIRMED |
| EMP-D45 | Admin reset thu hồi phiên cũ và bắt buộc đổi mật khẩu. | CONFIRMED |
| EMP-D46 | Giới hạn đăng nhập sai chống dò mật khẩu. | CONFIRMED |
| EMP-D47 | Không ghi mật khẩu vào audit hoặc trả về qua API. | CONFIRMED |
| EMP-D48 | Trang tài khoản cá nhân xem thông tin và tự đổi mật khẩu. | CONFIRMED |
| EMP-D49 | Staff mới chưa được cấp quyền nghiệp vụ. | CONFIRMED |
| EMP-D50 | Ẩn menu trái quyền; chặn URL/API trực tiếp. | CONFIRMED |
| EMP-D51 | Thay đổi quyền có hiệu lực từ yêu cầu tiếp theo. | CONFIRMED |
| EMP-D52 | Tách quyền xem giá bán, giá vốn, doanh thu, lợi nhuận, công nợ. | CONFIRMED |
| EMP-D53 | Staff không tự đổi vai trò, trạng thái, quyền. | CONFIRMED |
| EMP-D54 | Chức năng mới không tự cấp cho Staff. | CONFIRMED |
| EMP-D55 | Audit cấp/thu hồi: người, thời gian, trước/sau. | CONFIRMED |
| EMP-D56 | Đổi tên/mã không mất liên kết giao dịch cũ. | CONFIRMED |
| EMP-D57 | Dropdown hiển thị tên và mã để phân biệt trùng tên. | CONFIRMED |
| EMP-D58 | Hồ sơ hoạt động không tài khoản được chọn làm người thực hiện phù hợp, không làm người tạo xác thực. | CONFIRMED |
| EMP-D59 | Kích hoạt lại giữ định danh/lịch sử, kiểm tra quyền trước khi đăng nhập. | CONFIRMED |
| EMP-D60 | Lưu snapshot tên tại thời điểm giao dịch; báo cáo/tìm kiếm theo ID bất biến. | CONFIRMED |
