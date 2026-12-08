# Acceptance Criteria / Test Cases — Báo cáo cuối ngày

Các cặp dưới đây là **thiết kế kiểm thử, chưa chạy ứng dụng**. Dữ liệu đều giả lập. Mỗi dòng nêu Given/When (fixture và thao tác) và Then (tiêu chí chấp nhận); các gate nguồn không coi là pass production.

| AC / TC | REPORT-D | Kịch bản | Given / When | Then |
|---|---|---|---|---|
| AC-REPORT-001 / TC-REPORT-001 | 001–008 | Menu và scope | Mở menu với Admin | Có 7 mục scope; không kênh/tài chính; 6 mục chưa baseline không tuyên bố sẵn sàng |
| AC-REPORT-002 / TC-REPORT-002 | 006 | Link tài chính cũ | Kiểm tra form thu/chi | Không link đến route tài chính đã loại, hạch toán giữ |
| AC-REPORT-003 / TC-REPORT-003 | 009–012 | Default và layout | Mở Cuối ngày; đổi ngang | Sidebar/viewer, mặc định dọc, số liệu không đổi |
| AC-REPORT-004 / TC-REPORT-004 | 013,070 | Refresh | Thay nguồn giả lập từ bên ngoài; refresh | Snapshot mới đúng bộ lọc, không ghi nguồn |
| AC-REPORT-005 / TC-REPORT-005 | 014–015 | Điều hướng | Fixture 5 trang, nhập 3; đầu/cuối | Đúng trang; biên không vượt |
| AC-REPORT-006 / TC-REPORT-006 | 014–015,069 | Trang sai | Nhập 0 hoặc 6 khi có 5 trang | Không điều hướng ngoài phạm vi |
| AC-REPORT-007 / TC-REPORT-007 | 016–018 | Viewer | Zoom, tìm chữ, fullscreen | Chỉ đổi hiển thị, tổng không đổi |
| AC-REPORT-008 / TC-REPORT-008 | 019–021,065–067 | Xuất và in | Fixture 45 dòng, 3 trang; xuất ở trang 2 | Excel đủ 45 dòng numeric; PDF/in dùng cùng snapshot |
| AC-REPORT-009 / TC-REPORT-009 | 023 | Header | Tạo kỳ 01–03/12 | Tên shop, tiêu đề, kỳ và thời điểm lập rõ |
| AC-REPORT-010 / TC-REPORT-010 | 024–025 | Mode | Mở và đổi lần lượt 3 mode | Sales default; Hàng hóa/Thu chi khác nguồn |
| AC-REPORT-011 / TC-REPORT-011 | 026–031 | Ngày mặc định | Giả lập 00:01 giờ Việt Nam | Ngày local mới, không dùng UTC date đơn thuần |
| AC-REPORT-012 / TC-REPORT-012 | 027–030 | Giờ | Chọn ngày và giờ hợp lệ; bỏ giờ | Lọc theo khoảng; bỏ giờ lấy cả ngày |
| AC-REPORT-013 / TC-REPORT-013 | 028–030,069 | Khoảng sai | Từ sau đến, giờ sai | Không gửi truy vấn; báo lỗi |
| AC-REPORT-014 / TC-REPORT-014 | 032 | Tìm khách | Khách trùng tên, mã/SĐT khác | Chọn đúng ID, không gộp khách trùng tên |
| AC-REPORT-015 / TC-REPORT-015 | 033–035 | Actor | Người bán A, creator B, A inactive | Hai lọc độc lập; A vẫn tra lịch sử |
| AC-REPORT-016 / TC-REPORT-016 | 036–037 | Phương thức | Hai hóa đơn POS nhanh/thường không giao; một giao | Hai POS không giao cùng nhóm; COD không tự coi là phương thức quỹ |
| AC-REPORT-017 / TC-REPORT-017 | 038–040 | Lọc kết hợp | Chọn hai nhân viên, một khách; chuyển mode | OR nhân viên, AND khách; không áp bộ lọc không liên quan |
| AC-REPORT-018 / TC-REPORT-018 | 041–045 | Cột | Fixture có/không thu khác, VAT chưa chốt | Cột chính đúng; VAT chưa bật; total cuối; cột tùy chọn theo quyền |
| AC-REPORT-019 / TC-REPORT-019 | 046–049,059 | Thanh toán nhiều lần | Hóa đơn 1 triệu thu 300k,500k,200k ba ngày | Giá trị sale một lần; thực thu từng ngày; SL không lặp |
| AC-REPORT-020 / TC-REPORT-020 | 050 | Thu nợ cũ | Hóa đơn kỳ trước, kỳ này thu 200k | Chỉ 200k đủ điều kiện, không cộng cả hóa đơn |
| AC-REPORT-021 / TC-REPORT-021 | 051–052 | Đặt/cọc | Đặt 1 triệu, cọc 300k, sau đó phân bổ vào hóa đơn | Chưa phân bổ không là doanh thu; phân bổ hợp lệ ghi một lần; quỹ không thu lại |
| AC-REPORT-022 / TC-REPORT-022 | 053–054 | COD | COD 429k gồm ship 30k, giao thành công chưa thu | Chưa nhận quỹ không ghi; khi đủ điều kiện ghi hàng 399k, quỹ 429k |
| AC-REPORT-023 / TC-REPORT-023 | 055 | Cấn nợ | Hàng trả giảm nghĩa vụ chưa thu, không chi tiền | Giá trị trả riêng; thực thu không tự giảm do cấn nợ |
| AC-REPORT-024 / TC-REPORT-024 | 055 | Hoàn tiền | Đã thực hoàn phần hàng 150k đủ điều kiện, replay | Doanh thu giảm 150k đúng một lần |
| AC-REPORT-025 / TC-REPORT-025 | 056 | Snapshot giá | Bán 100k, sau đó sửa catalog thành 120k | Báo cáo dùng giá lịch sử |
| AC-REPORT-026 / TC-REPORT-026 | 057 | Hủy hợp lệ | Giao dịch bị hủy hợp lệ | Loại chỉ số hiện hành; lịch sử as-of chưa nghiệm thu |
| AC-REPORT-027 / TC-REPORT-027 | 058–059 | Số lượng | SKU bán 5, trả 2 hợp lệ, thu 3 lần | SL ròng 3, không nhân theo lần thu |
| AC-REPORT-028 / TC-REPORT-028 | 058 | Đơn vị | Fixture có SKU chai và hộp chưa quy đổi | Không cộng thành tổng hỗn hợp vô nghĩa |
| AC-REPORT-029 / TC-REPORT-029 | 060–063 | Thu khác/chuyển quỹ | Góp vốn 2 triệu, chuyển quỹ 500k | Không thành doanh thu; aggregate transfer không là thu/chi ngoài |
| AC-REPORT-030 / TC-REPORT-030 | 061 | Nguồn Thu chi | Phiếu thu +500k, chi -200k, hủy +100k | Dòng hợp lệ +300k ròng; không tính phiếu hủy |
| AC-REPORT-031 / TC-REPORT-031 | 064–065 | Tổng toàn tập | 20 dòng/page, 21 dòng mỗi dòng 10k | Tổng 210k ở mọi trang, export đủ 21 |
| AC-REPORT-032 / TC-REPORT-032 | 068 | Empty | Không giao dịch trong kỳ | Thông báo không dữ liệu, không lỗi |
| AC-REPORT-033 / TC-REPORT-033 | 068–070 | Error | Giả lập lỗi nguồn rồi retry | Báo lỗi, không số 0 giả, retry đúng filter |
| AC-REPORT-034 / TC-REPORT-034 | 071–073 | Quyền xem | Staff chỉ tạo hóa đơn, gọi report trực tiếp | Không cấp quyền mặc định; backend từ chối |
| AC-REPORT-035 / TC-REPORT-035 | 071–073 | Scope và field | Staff được xem phạm vi A nhưng không doanh thu | Không lộ dữ liệu B hoặc trường tiền qua total/export |
| AC-REPORT-036 / TC-REPORT-036 | 071–076 | Quyền export | Có preview nhưng không export; gọi API | Từ chối export; không suy ra quyền từ preview |
| AC-REPORT-037 / TC-REPORT-037 | 074 | Audit | Xuất báo cáo tài chính nhạy cảm/khách hàng hợp lệ | Ghi log xuất; không tạo hồ sơ báo cáo |
| AC-REPORT-038 / TC-REPORT-038 | 075 | Chống lặp | Nhấn xuất liên tiếp trong lúc xử lý | Không gửi lặp cùng yêu cầu đang chạy |
| AC-REPORT-039 / TC-REPORT-039 | 076 | Nhất quán | Nguồn đổi sau preview rồi in/export | Cùng snapshot hoặc yêu cầu refresh, không trộn dữ liệu |
| AC-REPORT-040 / TC-REPORT-040 | 008,070 | Read-only | Xem, lọc, in và xuất | Không thay đổi kho, công nợ, hóa đơn, ledger |
| AC-REPORT-041 / TC-REPORT-041 | 043,055,058 | Gate nguồn | Nguồn VAT/đổi hàng/đơn vị chưa có hợp đồng | Không giả số, không mở nghiệp vụ Pending |
