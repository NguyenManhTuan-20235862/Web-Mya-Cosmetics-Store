# Acceptance Criteria và Test Cases — SCR-CUS-001

Thiết kế kiểm thử, **chưa chạy** trên ứng dụng. Các hợp đồng Pending không coi là đã nghiệm thu.

| AC / TC | Given | When | Then |
|---|---|---|---|
| CUS-AC001 / CUS-TC001 | Danh sách có 25 khách active và 1 inactive | Vào trang | 20 dòng mới nhất, inactive ẩn, tổng 25 khách |
| CUS-AC002 / CUS-TC002 | Đã chọn dòng trang 1 | Qua trang 2, đổi lọc | Giữ khi qua trang, xóa khi đổi lọc |
| CUS-AC003 / CUS-TC003 | Hai dòng khách | Mở lần lượt | Chỉ một inline, mặc định Thông tin |
| CUS-AC004 / CUS-TC004 | Không có khách thỏa điều kiện | Lọc | Empty; lỗi tải không giả empty |
| CUS-AC005 / CUS-TC005 | Khách có hai số, tên có dấu | Tìm số phụ và tên không dấu | Đúng một khách |
| CUS-AC006 / CUS-TC006 | Tìm mã hóa đơn và email không khớp cùng khách | Tìm nâng cao | AND, không kết quả |
| CUS-AC007 / CUS-TC007 | Khách tạo bởi nhân viên inactive | Lọc người tạo | Tìm được lịch sử |
| CUS-AC008 / CUS-TC008 | Khách chưa khai giới tính | Chọn Tất cả rồi Nam | Có trong tất cả, không trong Nam |
| CUS-AC009 / CUS-TC009 | Nợ -100k, 0, 100k | Lọc -100k tới 0 | Bao gồm cả hai mút |
| CUS-AC010 / CUS-TC010 | Khách có 2 địa chỉ cùng tỉnh | Lọc khu vực | Không nhân đôi khách/tổng |
| CUS-AC011 / CUS-TC011 | Hai tài khoản | Lưu cột ở A | B không đổi; tối thiểu 1 cột hợp quyền |
| CUS-AC012 / CUS-TC012 | Không quyền tài chính | Xem danh sách/exports | Không lộ số tiền hay tổng trái quyền |
| CUS-AC013 / CUS-TC013 | Tên rỗng/mã trùng | Lưu | Không tạo khách |
| CUS-AC014 / CUS-TC014 | Tên trùng, mã mới, điện thoại trùng | Lưu | Cảnh báo điện thoại; không tự gộp |
| CUS-AC015 / CUS-TC015 | Mã trống, tên hợp lệ | Lưu | Mã unique, ID mới, active, nợ 0 |
| CUS-AC016 / CUS-TC016 | Điện thoại bắt đầu 0 | Lưu và mở lại | Giữ số 0 |
| CUS-AC017 / CUS-TC017 | Email sai hoặc sinh nhật tương lai | Lưu | Báo lỗi, không ghi |
| CUS-AC018 / CUS-TC018 | Ảnh 3MB hoặc loại sai | Thêm ảnh | Báo lỗi, không lưu ảnh đó |
| CUS-AC019 / CUS-TC019 | Form đã chỉnh | Đóng và chọn tiếp tục sửa | Giữ dữ liệu |
| CUS-AC020 / CUS-TC020 | Form thêm nhanh trong hóa đơn | Tạo khách | Dùng cùng ID/dịch vụ, không nhóm |
| CUS-AC021 / CUS-TC021 | Địa chỉ hợp lệ mới | Chọn mặc định thứ hai | Chỉ còn một mặc định |
| CUS-AC022 / CUS-TC022 | Địa chỉ không đủ giao | Tạo vận đơn | Không giao bằng dữ liệu thiếu |
| CUS-AC023 / CUS-TC023 | Vận đơn đã tạo snapshot | Sửa hồ sơ/địa chỉ | Snapshot lịch sử không đổi |
| CUS-AC024 / CUS-TC024 | Khách có 31.391k bán, 759k trả | Xem tổng | 30.632k net, không tính tiền thu hộ |
| CUS-AC025 / CUS-TC025 | Hóa đơn 1 triệu, thu 600k | Xem doanh số và Dashboard | Tổng bán 1 triệu nếu hoàn thành hợp lệ; doanh thu đủ điều kiện 600k |
| CUS-AC026 / CUS-TC026 | Phiếu trả kỳ này, hóa đơn kỳ trước | Lọc kỳ này | Trả tính ngày trả, không thêm bán cũ |
| CUS-AC027 / CUS-TC027 | Phiếu đặt chưa lập hóa đơn | Xem lịch sử doanh số | Không cộng tổng bán |
| CUS-AC028 / CUS-TC028 | Có bán +1000, thu -600, trả -500, hoàn +100 (nghìn) | Xem ledger | Dư 1000,400,-100,0 |
| CUS-AC029 / CUS-TC029 | Ledger nhiều loại | Chỉ lọc Thanh toán | Dư lịch sử giữ nguyên |
| CUS-AC030 / CUS-TC030 | Nợ 500/400/300 nghìn | Thu 700 nghìn FIFO | 500/200/0, dư tổng 500 nghìn |
| CUS-AC031 / CUS-TC031 | Hóa đơn còn 400k | Nhập phân bổ 401k | Chặn ghi |
| CUS-AC032 / CUS-TC032 | Thu 700k, phân bổ 500k | Lưu theo quyền | 200k chưa phân bổ, không thu lại khi phân bổ sau |
| CUS-AC033 / CUS-TC033 | Nợ 0 hoặc vượt nợ | Tạo phiếu thu nợ thường | Không ghi cho tới khi có chính sách riêng |
| CUS-AC034 / CUS-TC034 | Đã nhận cọc/COD | Thu lại phần đã nhận | Không ghi trùng |
| CUS-AC035 / CUS-TC035 | Tạo phiếu thu và in | Hủy cửa sổ in | Phiếu thu đã ghi vẫn tồn tại |
| CUS-AC036 / CUS-TC036 | Cùng request thu gửi 2 lần | Submit | Một lần ghi nhận (test thiết kế idempotency) |
| CUS-AC037 / CUS-TC037 | Nợ 1 triệu | Điều chỉnh target 800k có lý do | Delta -200k, nợ chi tiết hóa đơn không đổi |
| CUS-AC038 / CUS-TC038 | Điều chỉnh không có lý do hoặc thiếu quyền | Submit | Chặn ghi |
| CUS-AC039 / CUS-TC039 | Điều chỉnh không tiền thực tế | Xem Sổ quỹ/Dashboard/kho | Không có phiếu tiền/doanh thu/biến động tồn |
| CUS-AC040 / CUS-TC040 | Khách có giao dịch cũ | Ngừng hoạt động | Giữ lịch sử, không bán/đặt mới, còn thu nợ cũ |
| CUS-AC041 / CUS-TC041 | Khách inactive | Kích hoạt theo quyền | Cho sử dụng mới; lịch sử giữ |
| CUS-AC042 / CUS-TC042 | Khách có hóa đơn | Yêu cầu xóa | Không xóa cascade; xóa thật Pending |
| CUS-AC043 / CUS-TC043 | File import có mã trùng hoặc lỗi | Validate | Báo lỗi trước ghi, không tự ghi đè |
| CUS-AC044 / CUS-TC044 | File import có cột nợ | Import hồ sơ | Không cập nhật nợ |
| CUS-AC045 / CUS-TC045 | Chọn 2 khách trong 2 trang | Xuất file | Chỉ 2 khách hợp quyền, không CCCD mặc định |
| CUS-AC046 / CUS-TC046 | Không chọn dòng | Xuất file | Toàn bộ phạm vi lọc hợp quyền |
| CUS-AC047 / CUS-TC047 | Màn khách hàng/giá/POS | Kiểm tra nhóm | Không trường, cột, lọc, tạo nhóm hoặc scope giá theo nhóm |
| CUS-AC048 / CUS-TC048 | Màn nợ khách | Kiểm tra thao tác | Không Chiết khấu thanh toán hay Tạo QR; Thanh toán/Điều chỉnh còn |
| CUS-AC049 / CUS-TC049 | Trả hàng liên hóa đơn còn nợ | Xử lý nghĩa vụ | Ưu tiên hóa đơn gốc, không tự cấn hóa đơn khác |
| CUS-AC050 / CUS-TC050 | Khách lẻ không định danh | Bán thiếu tiền | Không cấp công nợ; không tạo hồ sơ giả |
