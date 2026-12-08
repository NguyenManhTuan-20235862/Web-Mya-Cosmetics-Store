# Acceptance Criteria và Test Cases thiết kế

Mỗi dòng là một cặp AC/TC; Given / When / Then. Trạng thái tất cả: NOT RUN. Các case gate chỉ nghiệm thu điều kiện, không khẳng định chức năng nguồn đã triển khai.

| AC / TC | Kịch bản | Given | When | Then |
|---|---|---|---|---|
| AC-CASH-001 / TC-CASH-001 | Mở lần đầu | Có quyền xem | Mở Sổ quỹ | Tiền mặt, Tháng này, Đã thanh toán mặc định |
| AC-CASH-002 / TC-CASH-002 | Tổng quỹ | Tiền mặt 10m, bank 5m | Chọn Tổng quỹ | Tồn 15m; không phải quỹ ghi phiếu |
| AC-CASH-003 / TC-CASH-003 | KPI mẫu | O=0, thu 9.907m, chi 9.907m | Tải kỳ | O=0; I=9.907m; E=−9.907m; C=0 |
| AC-CASH-004 / TC-CASH-004 | Quỹ đầu kỳ | Thu 500k trước kỳ, chi 100k trong kỳ | Xem kỳ | O=500k, C=400k |
| AC-CASH-005 / TC-CASH-005 | Lọc không đổi KPI | Có phiếu nhiều actor | Lọc một actor | List đổi; KPI không đổi |
| AC-CASH-006 / TC-CASH-006 | Hủy không vào số dư | Một phiếu hủy 100k | Hiện cả trạng thái | Dòng hủy thấy, số dư hiện hành không cộng |
| AC-CASH-007 / TC-CASH-007 | Tìm mã ghi chú | Nhiều phiếu | Nhập cả hai điều kiện | Kết quả phù hợp cả hai |
| AC-CASH-008 / TC-CASH-008 | Loại chứng từ | Có thu và chi | Bỏ hết lựa chọn loại | Hiện cả thu chi |
| AC-CASH-009 / TC-CASH-009 | Lọc nhân viên nghỉ | NV inactive có lịch sử | Chọn bộ lọc | Tra được chứng từ cũ |
| AC-CASH-010 / TC-CASH-010 | Phân trang | Có 51 phiếu | Chọn 20, sang trang | 20 dòng mặc định, số liệu toàn tập |
| AC-CASH-011 / TC-CASH-011 | Sao riêng | Hai tài khoản | A đánh sao | B không bị đổi |
| AC-CASH-012 / TC-CASH-012 | Chọn qua trang | Có >=2 trang | Chọn rồi sang trang, đổi lọc | Giữ khi sang trang; reset khi lọc |
| AC-CASH-013 / TC-CASH-013 | Cột | Đã chỉnh cột | Bỏ đến một cột rồi bỏ tiếp | Không cho dưới một; restore default |
| AC-CASH-014 / TC-CASH-014 | Inline | Hai phiếu | Mở lần lượt | Chỉ một inline |
| AC-CASH-015 / TC-CASH-015 | Thu tiền mặt | Đủ dữ liệu, thực nhận 100k | Lưu | Một phiếu thu +100k |
| AC-CASH-016 / TC-CASH-016 | Chi tiền mặt | Quỹ đủ, chi 100k | Lưu | Một phiếu chi −100k |
| AC-CASH-017 / TC-CASH-017 | Thiếu số dư | Quỹ 100k | Chi thủ công 101k | Chặn; không có voucher |
| AC-CASH-018 / TC-CASH-018 | Số tiền không hợp lệ | Form mở | Nhập 0 hoặc âm | Không lưu |
| AC-CASH-019 / TC-CASH-019 | Mã trùng | Mã đã dùng | Lưu mã đó | Chặn |
| AC-CASH-020 / TC-CASH-020 | Ngân hàng thiếu tài khoản | Chọn bank | Lưu khi chưa chọn account | Chặn |
| AC-CASH-021 / TC-CASH-021 | Người nộp khác | Form mở | Tạo đối tượng và lưu | Chọn đúng đối tượng; chưa sinh phiếu |
| AC-CASH-022 / TC-CASH-022 | Bỏ form | Form đã nhập | Bỏ qua | Không phát sinh phiếu |
| AC-CASH-023 / TC-CASH-023 | Lưu & In | Phiếu hợp lệ | Lưu & In rồi Cancel print | Phiếu vẫn tồn tại đúng một lần |
| AC-CASH-024 / TC-CASH-024 | Hạch toán | Chi điện 200k | Lưu hạch toán Có | Quỹ −200k; chi phí bổ sung một lần |
| AC-CASH-025 / TC-CASH-025 | Không hạch toán | Chi 200k không hạch toán | Lưu | Quỹ −200k; không thêm chi phí từ flag |
| AC-CASH-026 / TC-CASH-026 | Loại hệ thống | Loại đã có lịch sử | Admin yêu cầu xóa | Không xóa |
| AC-CASH-027 / TC-CASH-027 | Thu hóa đơn | Hóa đơn 1m, thực thu 600k | Commit | Thu 600k; nợ 400k nếu hợp lệ |
| AC-CASH-028 / TC-CASH-028 | Ghi nợ toàn bộ | Hóa đơn 1m chưa thu | Commit | Không phiếu thu |
| AC-CASH-029 / TC-CASH-029 | Nhập hàng một phần | PN 1m, trả 600k | Commit | Chi 600k; nghĩa vụ còn 400k |
| AC-CASH-030 / TC-CASH-030 | Cọc | Cọc 300k đã thu | Chuyển hóa đơn 1m, thu 700k | Tổng thu 1m; không thu lại cọc |
| AC-CASH-031 / TC-CASH-031 | Hoàn cọc thực tế | Có nghĩa vụ hợp lệ và gate mở | Thực trả 300k | Một chi 300k; không mở nhánh hủy order còn Pending |
| AC-CASH-032 / TC-CASH-032 | Cấn nợ trả hàng | Nợ gốc 300k, trả 400k, đã thu 700k | Cấn nợ rồi chi thực tế 100k | Không phiếu cho 300k cấn; chi 100k khi nhận xác nhận |
| AC-CASH-033 / TC-CASH-033 | Trả NCC | NCC hoàn tiền thực tế hợp lệ | Commit | Một phiếu thu đúng thực nhận |
| AC-CASH-034 / TC-CASH-034 | Điều chỉnh nợ | Nợ 1m, chỉnh còn 800k không tiền | Lưu | Không biến động quỹ |
| AC-CASH-035 / TC-CASH-035 | FIFO | Nợ 500k+400k, thu 700k | Tự phân bổ | 500k+200k; nợ còn 200k |
| AC-CASH-036 / TC-CASH-036 | Phân bổ lại | Thu chưa phân bổ 200k đã ghi | Phân bổ vào hóa đơn | Không phiếu thu mới |
| AC-CASH-037 / TC-CASH-037 | Vượt nợ | Nợ hợp lệ 300k | Nhập 301k ngoài trả trước | Chặn |
| AC-CASH-038 / TC-CASH-038 | COD giao thành công | COD 429k chưa vào quỹ | Đổi giao thành công | Không thu |
| AC-CASH-039 / TC-CASH-039 | COD từng phần | COD hợp lệ 429k | Xác nhận thực nhận 200k | Một thu 200k; còn 229k |
| AC-CASH-040 / TC-CASH-040 | COD từ hai màn | Sự kiện nhận cùng ID | Retry qua Hóa đơn/Vận đơn | Một phiếu thu |
| AC-CASH-041 / TC-CASH-041 | Ship thu hộ | Hàng 399k+ship 30k | Nhận đủ | Quỹ +429k; doanh thu hàng tối đa 399k đủ điều kiện |
| AC-CASH-042 / TC-CASH-042 | Chuyển quỹ | Cash 10m, bank 5m | Chuyển 3m | 7m/8m; tổng 15m; thu chi ngoài không đổi |
| AC-CASH-043 / TC-CASH-043 | Chuyển thất bại | Có 2 vế nhưng lỗi commit một vế | Ghi chuyển | Cả hai rollback |
| AC-CASH-044 / TC-CASH-044 | Chuyển trùng quỹ | Nguồn=đích | Lưu | Chặn |
| AC-CASH-045 / TC-CASH-045 | Sửa số tiền | Phiếu đã lưu | Mở sửa | Số tiền không sửa trực tiếp |
| AC-CASH-046 / TC-CASH-046 | Sửa note | Có quyền | Sửa ghi chú | Audit trước/sau; số dư không đổi |
| AC-CASH-047 / TC-CASH-047 | Hủy thiếu lý do | Phiếu ghi nhầm | Hủy không lý do | Chặn |
| AC-CASH-048 / TC-CASH-048 | Hủy nguồn chưa đủ gate | Phiếu auto đã phân bổ | Hủy trực tiếp | Chặn nếu không hoàn tác đầy đủ |
| AC-CASH-049 / TC-CASH-049 | Hoàn tiền thực tế | Thu thật trước đó | Thực trả lại hợp lệ | Phiếu chi mới; không xóa thu cũ |
| AC-CASH-050 / TC-CASH-050 | Xuất | 2 phiếu chọn qua trang | Xuất | Chỉ 2 phiếu, kiểm quyền |
| AC-CASH-051 / TC-CASH-051 | Không quyền | Staff không grant | Truy cập URL/API/Export | Từ chối, không rò số dư |
| AC-CASH-052 / TC-CASH-052 | Quyền nguồn | Staff được bán không được xem quỹ | Bán thực thu | Handler tạo phiếu hợp lệ; Staff không có quyền xem sổ |
| AC-CASH-053 / TC-CASH-053 | Chống lặp | Cùng request ID | Nhấn Lưu 2 lần | Một phiếu; không nhân đôi số dư |
| AC-CASH-054 / TC-CASH-054 | Không đổi kho | Phiếu thủ công/chuyển quỹ | Ghi nhận | Tồn kho không đổi |
| AC-CASH-055 / TC-CASH-055 | Phương thức không hỗ trợ | Chọn ví mới | Tạo voucher | Không có lựa chọn ví; không tự đổi dữ liệu cũ |
| AC-CASH-056 / TC-CASH-056 | Đang Pending | RET-002 đổi hàng chưa hợp đồng | Thử posting hàng đổi | Không mở nhánh chưa đủ hợp đồng |
