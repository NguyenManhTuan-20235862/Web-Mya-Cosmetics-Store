# Acceptance Criteria & Test Cases — Nhân viên

38 cặp tiêu chí/ca thiết kế; không phải kết quả kiểm thử. Given/When ở cột Kịch bản; Then ở Kết quả mong đợi. Môi trường test giả lập; không thay đổi dữ liệu shop thật.

| ID | Trace EMP-D | Kịch bản | Kết quả mong đợi | Trạng thái |
|---|---|---|---|---|
| AC-EMP-01 / TC-EMP-01 | 01–10 | Admin mở danh sách có cả active/inactive | Thấy active mặc định; mới trước; 20 dòng; đổi lọc, vai trò, tìm code/name/phone/username chính xác. | Chưa chạy |
| AC-EMP-02 / TC-EMP-02 | 07–09 | Đổi 10/50/100 và cấu hình cột A, đăng nhập B | Phân trang đúng; B không bị đổi cấu hình; không bỏ hết cột hợp lệ. | Chưa chạy |
| AC-EMP-03 / TC-EMP-03 | 10 | Mở chi tiết hai hàng lần lượt | Chi tiết đúng hàng, không lẫn hồ sơ. | Chưa chạy |
| AC-EMP-04 / TC-EMP-04 | 11–16 | Tạo hồ sơ tên hợp lệ, mã trống, các trường optional trống | Sinh mã duy nhất, active, không ép trường tùy chọn. | Chưa chạy |
| AC-EMP-05 / TC-EMP-05 | 11–12 | Tạo hồ sơ trùng tên rồi mã trùng | Trùng tên được; mã trùng bị từ chối. | Chưa chạy |
| AC-EMP-06 / TC-EMP-06 | 12 | Gửi tên chỉ khoảng trắng | Từ chối; không tạo dữ liệu. | Chưa chạy |
| AC-EMP-07 / TC-EMP-07 | 14 | Ảnh vượt 2MB | Từ chối ảnh, không lưu vượt giới hạn. | Chưa chạy |
| AC-EMP-08 / TC-EMP-08 | 17–18,58 | Tạo hồ sơ không account | Không đăng nhập được; vẫn chọn làm assignee nếu active. | Chưa chạy |
| AC-EMP-09 / TC-EMP-09 | 41 | Admin cấp account cho hồ sơ đã có | Giữ ID và lịch sử; có đúng một account. | Chưa chạy |
| AC-EMP-10 / TC-EMP-10 | 18 | Thử cấp account lần hai | Từ chối, giữ liên kết ban đầu. | Chưa chạy |
| AC-EMP-11 / TC-EMP-11 | 19,42 | Username STAFF01 đã tồn tại, tạo staff01 | Từ chối trùng hoa thường. | Chưa chạy |
| AC-EMP-12 / TC-EMP-12 | 20–21,43–44 | Tạo password-only với 14 rồi 15 ký tự hợp lệ | 14 bị từ chối; 15 có thể chấp nhận nếu đạt chính sách; hiện/ẩn không đổi nội dung. | Chưa chạy |
| AC-EMP-13 / TC-EMP-13 | 21 | Account mới login trước đổi mật khẩu | Chỉ cho luồng đổi mật khẩu; API nghiệp vụ bị chặn. | Chưa chạy |
| AC-EMP-14 / TC-EMP-14 | 22–23,47 | Admin xem hồ sơ, response, audit sau tạo/reset | Không có password cũ/mới/hash/token; lưu hash an toàn. | Chưa chạy |
| AC-EMP-15 / TC-EMP-15 | 24,48 | Nhân viên tự đổi mật khẩu và truy cập self account | Đổi được mật khẩu theo xác thực, chỉ xem hồ sơ mình. | Chưa chạy |
| AC-EMP-16 / TC-EMP-16 | 45 | Admin reset khi nhân viên còn phiên cũ | Phiên cũ bị thu hồi; lần login sau phải đổi. | Chưa chạy |
| AC-EMP-17 / TC-EMP-17 | 46 | Thử sai mật khẩu liên tục | Áp dụng giới hạn, không rò mật khẩu; ngưỡng cụ thể Pending. | Chưa chạy |
| AC-EMP-18 / TC-EMP-18 | 25–28,49 | Tạo Staff mới và cấp một quyền nghiệp vụ | Ban đầu deny toàn bộ nghiệp vụ; chỉ quyền đã cấp có hiệu lực. | Chưa chạy |
| AC-EMP-19 / TC-EMP-19 | 26,30 | Staff gọi API tạo account người khác; Admin thao tác tương tự | Staff bị chặn; Admin được phép theo guard. | Chưa chạy |
| AC-EMP-20 / TC-EMP-20 | 31 | Chỉ còn một Admin hoạt động, thử hạ quyền hoặc khóa | Từ chối, giữ khả năng quản trị. | Chưa chạy |
| AC-EMP-21 / TC-EMP-21 | 31 | Hai Admin đồng thời hạ quyền/khóa lẫn nhau | Không thể làm mất Admin cuối (kiểm thử thiết kế concurrency). | Chưa chạy |
| AC-EMP-22 / TC-EMP-22 | 32,50 | Staff không quyền truy cập trực tiếp URL/API | Menu ẩn; server từ chối; không trả dữ liệu. | Chưa chạy |
| AC-EMP-23 / TC-EMP-23 | 51 | Thu hồi quyền khi Staff đang mở màn | Request tiếp theo bị từ chối; không chỉ chờ đăng nhập lại. | Chưa chạy |
| AC-EMP-24 / TC-EMP-24 | 52 | Chỉ cấp xem giá bán; gọi giá vốn/lợi nhuận/doanh thu/nợ | Không trả trường trái quyền qua list, detail, totals hoặc export. | Chưa chạy |
| AC-EMP-25 / TC-EMP-25 | 29 | Có quyền xem mà không quyền sửa/hủy/xuất | Chặn action riêng và API tương ứng. | Chưa chạy |
| AC-EMP-26 / TC-EMP-26 | 53 | Staff thử tự sửa role/status/quyền bằng API | Từ chối; giữ dữ liệu. | Chưa chạy |
| AC-EMP-27 / TC-EMP-27 | 54 | Thêm quyền/module nghiệp vụ mới | Staff cũ không tự có quyền mới. | Chưa chạy |
| AC-EMP-28 / TC-EMP-28 | 55 | Admin cấp rồi thu hồi quyền | Audit có actor, target, thời gian, before/after; không chứa bí mật. | Chưa chạy |
| AC-EMP-29 / TC-EMP-29 | 33–35 | A login lập hóa đơn, chọn B bán | Creator=A do server, seller=B; không giả actor. | Chưa chạy |
| AC-EMP-30 / TC-EMP-30 | 35–36,58 | Chọn B active không account và C inactive | B chọn được theo quyền; C không dùng cho giao dịch mới. | Chưa chạy |
| AC-EMP-31 / TC-EMP-31 | 37,57 | Lọc chứng từ cũ của hai người trùng tên, một đã nghỉ | Có cả inactive, tên+mã phân biệt, lọc bằng ID. | Chưa chạy |
| AC-EMP-32 / TC-EMP-32 | 38 | Ngừng hoạt động account đang login | Chặn login và request phiên cũ; không chọn làm assignee mới. | Chưa chạy |
| AC-EMP-33 / TC-EMP-33 | 39,59 | Kích hoạt lại hồ sơ inactive | ID/lịch sử giữ; kiểm tra quyền trước login; không tự tăng quyền. | Chưa chạy |
| AC-EMP-34 / TC-EMP-34 | 40,56,60 | Đổi tên/mã nhân viên có hóa đơn cũ | ID giữ; snapshot tên chứng từ không đổi; tìm và báo cáo theo ID. | Chưa chạy |
| AC-EMP-35 / TC-EMP-35 | 40 | Thử xóa vĩnh viễn qua UI/API | Không có nghiệp vụ xóa; lịch sử nguyên vẹn. | Chưa chạy |
| AC-EMP-36 / TC-EMP-36 | 02–03 | Kiểm tra menu và feature list | Không lương, chấm công, ca, HR, import/export hồ sơ. | Chưa chạy |
| AC-EMP-37 / TC-EMP-37 | 33–40 | Ngừng nhân viên có đơn đang giao và công nợ cũ | Không tự hủy/chuyển chứng từ hoặc ghi tiền/kho. | Chưa chạy |
| AC-EMP-38 / TC-EMP-38 | 29,54 | Chọn tất cả quyền Staff | Không bao gồm Admin-only, Pending hoặc EXCLUDED; không mở nghiệp vụ mới. | Chưa chạy |
