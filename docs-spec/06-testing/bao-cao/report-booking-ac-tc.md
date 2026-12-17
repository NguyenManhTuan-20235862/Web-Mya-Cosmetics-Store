# Acceptance Criteria & Test Cases — thiết kế, chưa chạy

| AC/TC | Given | When / tình huống | Then | RBOOK-D |
|---|---|---|---|---|
| AC-RBOOK-01 / TC-RBOOK-01 | Mở đúng mặc định | Tài khoản có quyền, vào màn hình | Chart/Hàng hóa/Tuần này/giao Toàn thời gian, hai checkbox không chọn | 001–010 |
| AC-RBOOK-02 / TC-RBOOK-02 | Chuyển view | Lọc SKU rồi đổi Report và quay lại | Điều kiện chung giữ; nhóm hàng chỉ ở Report | 007,040 |
| AC-RBOOK-03 / TC-RBOOK-03 | Sidebar | Thu gọn rồi mở | Không mất filter | 009 |
| AC-RBOOK-04 / TC-RBOOK-04 | Ngoài scope | Kiểm menu và payload | Không có kênh, đối tác, chi nhánh, nhóm khách | 010 |
| AC-RBOOK-05 / TC-RBOOK-05 | Tuần và múi giờ | Ngày 05/12/2026 tại +07 | Tuần từ 30/11; tới CN theo kỳ, không tính giao dịch tương lai không có | 011–014,021 |
| AC-RBOOK-06 / TC-RBOOK-06 | Khoảng ngày đặt | Chọn ngày bắt đầu lớn hơn kết thúc | Không chạy lọc sai; thông báo lỗi | 014 |
| AC-RBOOK-07 / TC-RBOOK-07 | Giao null | Phiếu A có ngày giao, B null; toàn thời gian | Cả A và B được xét | 015,018 |
| AC-RBOOK-08 / TC-RBOOK-08 | Giao tương lai | Ngày dự kiến tuần sau; lọc tuần sau | A xuất hiện nếu ngày đặt phù hợp | 016–020 |
| AC-RBOOK-09 / TC-RBOOK-09 | Giao null có khoảng | Chọn khoảng cụ thể | B không xuất hiện | 019 |
| AC-RBOOK-10 / TC-RBOOK-10 | Trạng thái mặc định | Có draft lưu, completed, canceled | Draft/completed tính; hủy không tính | 022–025,072,075 |
| AC-RBOOK-11 / TC-RBOOK-11 | Xem hủy | Chọn chỉ canceled | Xem lịch sử hủy; tổng nhu cầu hợp lệ không cộng | 025 |
| AC-RBOOK-12 / TC-RBOOK-12 | Khách hàng | Tìm mã/tên/điện thoại và Khách lẻ | Đúng khách thuộc quyền, không loại khách lẻ | 026–027 |
| AC-RBOOK-13 / TC-RBOOK-13 | Lọc SKU | Phiếu A có X và Y, lọc X | Chỉ dòng X được tính | 028–029 |
| AC-RBOOK-14 / TC-RBOOK-14 | Nhóm cha/con | Chọn cha chứa SKU X và SKU đa nhóm | X đúng phạm vi; không đếm trùng | 031,045 |
| AC-RBOOK-15 / TC-RBOOK-15 | Nhân viên | Người tạo A, nhận đặt B đã inactive | Lọc B có phiếu; không quy cho A | 032 |
| AC-RBOOK-16 / TC-RBOOK-16 | Pending filter | Mở mối quan tâm/Loại hàng | Không bật chức năng chưa chốt | 006,030 |
| AC-RBOOK-17 / TC-RBOOK-17 | Gộp ID | Hai variant cùng Product và một Product trùng tên | Chỉ cùng ID được gộp | 033–036 |
| AC-RBOOK-18 / TC-RBOOK-18 | Đơn vị quy đổi | 2 hộp × factor 5 và 3 chiếc cùng base | 13 chiếc nếu factor lịch sử hợp lệ | 037 |
| AC-RBOOK-19 / TC-RBOOK-19 | Đơn vị không hợp lệ | Không có factor hoặc khác loại đơn vị | Giữ riêng, không tạo tổng SL sai | 038,063 |
| AC-RBOOK-20 / TC-RBOOK-20 | Bảo toàn tiền | Gộp bật/tắt cùng tập | Giá trị không đổi | 039 |
| AC-RBOOK-21 / TC-RBOOK-21 | Hai checkbox | Bật gộp cả hai | Nhóm → Product → SKU → phiếu; không đếm trùng | 040–045 |
| AC-RBOOK-22 / TC-RBOOK-22 | Nhóm chưa gán | SKU không thuộc nhóm | Chưa phân nhóm | 044 |
| AC-RBOOK-23 / TC-RBOOK-23 | Nhóm nhiều lựa chọn | SKU có 2 nhóm và chưa có quy tắc đại diện | Không tự gán hoặc nhân tổng; báo dependency | 045 |
| AC-RBOOK-24 / TC-RBOOK-24 | Top10 | 12 SKU cùng đơn vị, có tie | 10 thanh giảm dần, tie mã | 046–051 |
| AC-RBOOK-25 / TC-RBOOK-25 | Ít hơn 10 | Fixture 3 và 2 | Chỉ hai thanh đúng số lượng | 049–050 |
| AC-RBOOK-26 / TC-RBOOK-26 | Tooltip | Hover trên hàng có quyền | Mã/tên/đơn vị/SL/giá trị chính xác | 052 |
| AC-RBOOK-27 / TC-RBOOK-27 | Top10 mixed units | Các SKU không có cơ sở chung | Không hiển thị xếp hạng sai như đã biết; gate Pending | 037–038,048 |
| AC-RBOOK-28 / TC-RBOOK-28 | Gộp biểu đồ | Toggle cùng loại | Chart cập nhật đúng tập nhóm | 053 |
| AC-RBOOK-29 / TC-RBOOK-29 | Report tổng | Fixture 201000 và 136000, phân trang | 2 mặt hàng, 5 đơn vị tương thích, 337000 toàn tập | 058–065 |
| AC-RBOOK-30 / TC-RBOOK-30 | Drill-down | Mở hai dòng, click mã có/không quyền | Mở nhiều, điều hướng đúng quyền | 066–069 |
| AC-RBOOK-31 / TC-RBOOK-31 | Tab chưa lưu | Mở tab POS chưa lưu | Không có dòng báo cáo | 070–071 |
| AC-RBOOK-32 / TC-RBOOK-32 | Chuyển hóa đơn | Đặt 5, hóa đơn 5 | SL đặt vẫn 5, không thành 10 | 073–077 |
| AC-RBOOK-33 / TC-RBOOK-33 | Giảm toàn phiếu | 337000, giảm toàn phiếu 33700 | Giá trị đặt 337000; phải trả 303300 là chỉ số khác | 078–079 |
| AC-RBOOK-34 / TC-RBOOK-34 | Giảm dòng | 2 × (68000−3000) | 130000, không trừ lần nữa | 078 |
| AC-RBOOK-35 / TC-RBOOK-35 | Đổi giá | Giá phiếu 67000, bảng giá mới 70000 | Dùng 67000 | 080–081 |
| AC-RBOOK-36 / TC-RBOOK-36 | Tiền đặt cọc | Cọc 303300 rồi phân bổ invoice | Giá trị đặt không đổi; không ghi doanh thu từ báo cáo | 082–083 |
| AC-RBOOK-37 / TC-RBOOK-37 | Không mutation | Chụp số dư kho, giá vốn, sổ quỹ/công nợ trước và sau đọc/in/xuất | Không thay đổi | 084–086,100 |
| AC-RBOOK-38 / TC-RBOOK-38 | Export scope | Report >1 trang | Xuất toàn bộ tập hợp lệ và chi tiết; không chart export | 087–090 |
| AC-RBOOK-39 / TC-RBOOK-39 | Snapshot | Đổi nguồn giữa render và export | Export/in dùng snapshot đang xem, không tạo chứng từ | 091–093 |
| AC-RBOOK-40 / TC-RBOOK-40 | RBAC | Staff không có quyền toàn shop hoặc export | Backend chặn, không rò dữ liệu qua tổng/đích/file | 094–096 |
| AC-RBOOK-41 / TC-RBOOK-41 | Audit/idempotence | Xuất dữ liệu nhạy cảm, double-click | Audit đúng quyền, không tạo trùng yêu cầu theo hợp đồng | 097–098 |
| AC-RBOOK-42 / TC-RBOOK-42 | State | Không có dòng, zero hợp lệ, dữ liệu thiếu, lỗi, forbidden | Phân biệt Empty/0/N/A/Error/Forbidden | 055,099 |

Các trường hợp gate Pending chỉ xác nhận không giả kết quả hoặc mở nghiệp vụ; không chứng minh tính năng Pending đã triển khai. [report-booking-decisions-v1.0](../../07-management/decisions/report-booking-decisions-v1.0.md)
