# AC/TC — SCR-PUR-IMP-001

Đặc tả kiểm thử, chưa chạy. Các ca tích hợp có hợp đồng nguồn mở không được tính đạt.

| AC / TC | Kịch bản | Kết quả kỳ vọng | D |
|---|---|---|---|
| AC-IMP-01 / TC-IMP-01 | Mở danh sách: ngày tạo giảm dần, default20; đổi 10/50/100, trang cuối và không kết quả. | Đúng thứ tự, tổng/phân trang nhất quán, không lặp phiếu. | 01–02 |
| AC-IMP-02 / TC-IMP-02 | Hai tài khoản đánh dấu sao khác nhau; lọc sao header. | Sao không lan sang tài khoản khác; kết quả đúng. | 03–04 |
| AC-IMP-03 / TC-IMP-03 | Chọn trang 1, sang trang 2 chọn thêm; đổi lọc/tìm kiếm. | Selection giữ qua trang, reset khi đổi điều kiện. Không có bulk hủy. | 05–06 |
| AC-IMP-04 / TC-IMP-04 | Mở A rồi B; nhấn checkbox/sao. | Một detail mở, thao tác chọn không thực thi nghiệp vụ. | 07 |
| AC-IMP-05 / TC-IMP-05 | Cấu hình 18 cột; thử ẩn cột cuối, reset, reload, tài khoản khác. | 6 cột mặc định; không ẩn hết; lưu riêng; không Chi nhánh/Số HĐ. | 08–10 |
| AC-IMP-06 / TC-IMP-06 | Mở trang có ba trạng thái; bỏ toàn bộ checkbox. | Mặc định tạm+đã nhập; bỏ hết trả đủ trạng thái. | 12–13 |
| AC-IMP-07 / TC-IMP-07 | Dữ liệu có ngày tạo tháng trước, ngày nhập tháng này; custom và biên ngày. | Lọc theo ngày nhập; dùng common; trường hợp thiếu ngày chờ hợp đồng lập phiếu. | 14–16 |
| AC-IMP-08 / TC-IMP-08 | Chọn nhiều creator/receiver; có nhân viên nghỉ. | Hai filter độc lập, hiện nhãn inactive; kết hợp theo thiết kế lọc. | 17–18 |
| AC-IMP-09 / TC-IMP-09 | Tìm mã, tên có/không dấu, hoa/thường; nhiều hàng cùng khớp. | Không lặp phiếu, điều kiện giữa các trường AND. | 19–20 |
| AC-IMP-10 / TC-IMP-10 | Nhập ghi chú và ghi chú hàng, thu gọn rồi mở rộng. | Giữ giá trị; không loại bỏ điều kiện đã áp dụng. | 21 |
| AC-IMP-11 / TC-IMP-11 | Xem phiếu tạm, chọn người nhập/ngày nhập; thử sửa creator. | Người tạo bất biến; cho phép metadata draft theo quyền. | 22–24 |
| AC-IMP-12 / TC-IMP-12 | Xem RECEIVED; thử chỉnh hàng/giá/ngày/người nhập qua UI/API. | Bị chặn; dữ liệu nguồn không thay đổi. | 25,42 |
| AC-IMP-13 / TC-IMP-13 | Sửa ghi chú RECEIVED với và không có quyền. | Có quyền lưu kèm audit; không quyền chặn; không đổi tồn, tiền, nợ. | 26 |
| AC-IMP-14 / TC-IMP-14 | Click NCC và mã SKU khi có/thiếu quyền, thực thể inactive. | Mở đúng ID hoặc báo lỗi quyền, không mất ngữ cảnh. | 27–28 |
| AC-IMP-15 / TC-IMP-15 | Lọc một dòng trong chi tiết mẫu 4 dòng; có dòng giá 0. | Tổng kết vẫn 4 dòng, 370 theo dữ liệu mẫu, 84.750.000; giá 0 không hiển thị như null. | 29–30 |
| AC-IMP-16 / TC-IMP-16 | Lưu/đọc DRAFT, kiểm kho/công nợ/giá vốn. | Không post bất kỳ biến động; tích hợp thực tế chưa chạy. | 33 |
| AC-IMP-17 / TC-IMP-17 | Hoàn thành hợp lệ; lỗi một nguồn, gửi lặp. | Kỳ vọng tất cả hoặc không, không post trùng; BLOCKED nghiệm thu chờ hợp đồng kỹ thuật và Sổ quỹ; IMP-002 đã chốt nguyên tắc. | 34,39 |
| AC-IMP-18 / TC-IMP-18 | Hủy DRAFT: bỏ qua xác nhận, rồi xác nhận. | Bỏ qua giữ nguyên; xác nhận giữ lịch sử CANCELLED, không tạo biến động. | 35–36 |
| AC-IMP-19 / TC-IMP-19 | Thử hủy RECEIVED hoặc sửa CANCELLED qua action/API. | Không cho hủy RECEIVED; không bật mutation CANCELLED chưa chốt. | 37 |
| AC-IMP-20 / TC-IMP-20 | Lưu hai phiếu và thử đổi mã. | Mã duy nhất, bất biến; cơ chế phát sinh mã chờ API. | 38 |
| AC-IMP-21 / TC-IMP-21 | Sao chép phiếu có thanh toán, rồi hủy bản nháp chưa lưu. | NCC/dòng hàng được lấy, không ID cũ/thanh toán; không post; chính sách trường chi tiết chờ IMP-002. | 40 |
| AC-IMP-22 / TC-IMP-22 | Mở phiếu từng trạng thái; lưu trường không được phép. | Mở đúng trạng thái; server không chấp nhận sửa trái quyền. | 41–42 |
| AC-IMP-23 / TC-IMP-23 | Trả hàng từ DRAFT/CANCELLED/RECEIVED đã hết lượng và còn lượng. | Chỉ RECEIVED đủ điều kiện; BLOCKED chờ module trả xác nhận nguồn lượng. | 43 |
| AC-IMP-24 / TC-IMP-24 | Xuất nhiều trang hoặc không chọn; XLSX/CSV; không quyền, rỗng, mã có zero. | Đúng tập; không lộ trường/đổi trạng thái; bảo vệ formula injection. Mẫu pending. | 44 |
| AC-IMP-25 / TC-IMP-25 | Thử bánh răng, ?, Thiết lập giá, thẻ giá, in tem, in phiếu khi thiếu mẫu. | Không kích hoạt chức năng Pending; trạng thái in chứng từ chỉ scope, mẫu chưa nghiệm thu. | 11,31–32,45–46 |
| AC-IMP-26 / TC-IMP-26 | Request cũ trả sau request mới, đổi lọc khi đang tải detail, lỗi mạng. | Chỉ dùng phản hồi khớp context, loading/error/retry; không xuất sai ID. | 01–08; thiết kế an toàn |

[Đặc tả](../../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md)

**Bổ sung kiểm thử liên nguồn:** AC-IMP2-27 / TC-IMP2-27 kiểm hàng tổng RECEIVED toàn tập lọc, không cộng draft/cancelled; P trước thanh toán không phải nợ NCC. Xem [AC/TC lập phiếu](purchase-receipt-create-ac-tc.md). Chưa chạy.
