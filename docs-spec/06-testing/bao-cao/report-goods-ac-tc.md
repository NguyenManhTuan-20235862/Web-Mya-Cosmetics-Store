# Acceptance Criteria và Test Cases — SCR-REPORT-004

43 cặp thiết kế, chưa chạy; kỳ vọng nghiệp vụ đối với phần Pending là gate, không chứng nhận đã có chức năng. Fixture ảnh 7 chỉ có tổng và 7 dòng, test tổng phải dùng fixture đủ 10 dòng tổng hợp/nguồn chuẩn, không bịa 3 dòng.

| AC / TC | RGOODS-D | Given | When | Then |
|---|---|---|---|---|
| AC-RGOODS-001 / TC-RGOODS-001 | 001–005 | Người có quyền mở menu Hàng hóa | Mở trang lần đầu | Biểu đồ, Bán hàng, Tuần này, không gộp |
| AC-RGOODS-002 / TC-RGOODS-002 | 006–012 | Có 5 tên mối quan tâm | Kiểm tra scope | 4 UI chưa có ảnh giữ Pending; không banner/kênh/đối tác/chi nhánh |
| AC-RGOODS-003 / TC-RGOODS-003 | 013–017 | Ngày 05/12/2026, VN | Chọn Tuần này | Bắt đầu 30/11, tuần kết thúc Chủ nhật; không lẫn UTC |
| AC-RGOODS-004 / TC-RGOODS-004 | 015–017 | Khoảng tùy chỉnh không hợp lệ | Áp dụng | Validation; không chạy query sai |
| AC-RGOODS-005 / TC-RGOODS-005 | 018–019 | SKU có tên chứa dấu | Tìm mã/tên không dấu | Khớp đúng SKU |
| AC-RGOODS-006 / TC-RGOODS-006 | 020 | Loại hàng chưa có dropdown | Kiểm tra release gate | Không mở chức năng chưa xác minh |
| AC-RGOODS-007 / TC-RGOODS-007 | 021–024 | Nhóm cha có con; chọn hai nhóm | Áp dụng với mã hàng | OR nhóm, AND mã; dòng không bị nhân |
| AC-RGOODS-008 / TC-RGOODS-008 | 025 | Có filter đang áp dụng | Chuyển Report mode | Giữ filter tương thích |
| AC-RGOODS-009 / TC-RGOODS-009 | 026–032 | Hai SKU cùng Product khác tên | Bật gộp | Gộp theo ID; tiền không đổi |
| AC-RGOODS-010 / TC-RGOODS-010 | 029–031 | Hai đơn vị factor hợp lệ lịch sử | Gộp | Quy đổi theo factor lịch sử, không dùng factor hiện tại |
| AC-RGOODS-011 / TC-RGOODS-011 | 029–031 | Đơn vị không tương thích | Gộp hoặc xếp hạng | Tách lượng; không xếp chung tùy tiện; gate nếu cần |
| AC-RGOODS-012 / TC-RGOODS-012 | 033–034 | Bán hàng | Chuyển Report và bật hai checkbox | Gộp nhóm chỉ report; kết hợp hợp lệ |
| AC-RGOODS-013 / TC-RGOODS-013 | 035–037 | SKU thuộc nhiều nhóm hoặc chưa nhóm | Gộp nhóm | Không trùng; chưa nhóm riêng; đa nhóm giữ gate |
| AC-RGOODS-014 / TC-RGOODS-014 | 038–045 | Có 13 hàng có giá trị hợp lệ | Xem chart | Hai Top10 độc lập, giảm dần, tối đa 10 |
| AC-RGOODS-015 / TC-RGOODS-015 | 043–044 | Có 3 hàng phù hợp | Xem chart | Chỉ 3 thanh, không pad |
| AC-RGOODS-016 / TC-RGOODS-016 | 046–047 | Hai giá trị bằng nhau | Refresh/hover | Tie ổn định; tooltip đúng tên/mã/đơn vị/giá trị |
| AC-RGOODS-017 / TC-RGOODS-017 | 048 | Trả kỳ này nhiều hơn bán | Xem chart và bảng | Giữ giá trị âm, trục zero |
| AC-RGOODS-018 / TC-RGOODS-018 | 049–050 | Chart đang mở | Đổi filter/gộp | Cả hai chart cập nhật; không nút xuất riêng |
| AC-RGOODS-019 / TC-RGOODS-019 | 051–055 | Report Bán hàng | Tạo báo cáo | Tiêu đề, ngày, kỳ, chú thích phân bổ, 7 cột và đơn vị khi cần |
| AC-RGOODS-020 / TC-RGOODS-020 | 056–062 | Tập 25 SKU qua nhiều trang | Xem tổng và page | Tổng toàn tập, không Top10; mặc định DT thuần giảm dần |
| AC-RGOODS-021 / TC-RGOODS-021 | 063–064 | Người có/không quyền hàng hóa | Xem link và đổi hướng | Không bypass quyền, link thực tế Pending; viewer dọc/ngang/zoom/page |
| AC-RGOODS-022 / TC-RGOODS-022 | 065–066 | Bán kỳ 1, trả tiền kỳ 2 | Lọc kỳ 1 và 2 | Báo cáo giao dịch không lẫn ngày thực thu |
| AC-RGOODS-023 / TC-RGOODS-023 | 067–068 | Phiếu đặt, chưa đủ ghi nhận, đã vô hiệu | Tạo báo cáo | Không ghi vào bán; mapping trạng thái theo nguồn |
| AC-RGOODS-024 / TC-RGOODS-024 | 069–072 | Dòng 200k/300k, giảm toàn phiếu 50k | Tổng hợp | 180k/270k; tổng 450k, không trừ hai lần |
| AC-RGOODS-025 / TC-RGOODS-025 | 071–072 | Phân bổ tạo phần lẻ hoặc mẫu số 0 | Tính | Không sai tổng; dùng contract đã có hoặc đánh dấu gate |
| AC-RGOODS-026 / TC-RGOODS-026 | 073–075 | SL bán 43, trả 1; bán 2.860.900, trả 67.000 | Tính | SL ròng 42, DT thuần 2.793.900 |
| AC-RGOODS-027 / TC-RGOODS-027 | 076–077 | Hoàn tiền khác giá trị trả; có ship thu hộ | Báo cáo | Dùng giá trị hàng; loại ship, không lấy tiền hoàn thay thế |
| AC-RGOODS-028 / TC-RGOODS-028 | 078 | Giao dịch đổi có hàng thay thế | Tổng hợp | Tách hai sự kiện hợp lệ; không double count; giữ gate nguồn |
| AC-RGOODS-029 / TC-RGOODS-029 | 079–084 | DT giao dịch 1 triệu, cost ròng 650k | Tính lợi nhuận khi nguồn đủ | 350k; 35%; không trộn basis |
| AC-RGOODS-030 / TC-RGOODS-030 | 080–082 | Giá vốn hiện tại đổi sau bán | Tính lại | Giữ cost lịch sử, hoàn nhập đúng snapshot |
| AC-RGOODS-031 / TC-RGOODS-031 | 084–086 | DT bằng 0/âm hoặc thiếu cost | Tính | Tỷ suất N/A; thiếu cost cảnh báo, không tính 0 |
| AC-RGOODS-032 / TC-RGOODS-032 | 087–091 | Tồn/cost lịch sử khác hiện tại | Xem as-of | Dùng tồn và cost tại thời điểm, theo kho |
| AC-RGOODS-033 / TC-RGOODS-033 | 092–095 | SKU hộp/lẻ chung tồn; inactive còn tồn | Định giá | Một tồn vật lý; inactive tính, âm/thiếu cost gate |
| AC-RGOODS-034 / TC-RGOODS-034 | 096–100 | Đầu 100, nhập 55, xuất 40 | Tổng hợp | Cuối 115; ledger canonical |
| AC-RGOODS-035 / TC-RGOODS-035 | 101–105 | Đặt hàng, phiếu tạm, thanh toán, kiểm kho delta | Đọc ledger | Ba loại đầu không biến động; kiểm kho chỉ delta; hủy theo ledger |
| AC-RGOODS-036 / TC-RGOODS-036 | 106–109 | Ledger có hai sự kiện cùng timestamp | Xem chi tiết | Trình tự ổn định, tồn sau khớp thẻ kho; link theo quyền |
| AC-RGOODS-037 / TC-RGOODS-037 | 096–109 | Hóa đơn giao, vận đơn lấy hàng và giao thành công | Đọc biến động | Chỉ một xuất khi Đã lấy hàng; không xuất thêm khi giao thành công |
| AC-RGOODS-038 / TC-RGOODS-038 | 110–114 | Report có nhiều trang và snapshot | Xuất Excel/PDF/in | Toàn tập lọc; ô số; snapshot nhất quán |
| AC-RGOODS-039 / TC-RGOODS-039 | 115–118 | Staff không quyền cost/lợi nhuận | Gọi UI/API/export | Backend không trả field/tổng/tooltip nhạy cảm |
| AC-RGOODS-040 / TC-RGOODS-040 | 119–122 | Có quyền xuất và bấm lặp; lỗi mạng | Xuất | Audit, chống trùng, lỗi rõ; không thay số thiếu bằng 0 |
| AC-RGOODS-041 / TC-RGOODS-041 | 120–121 | Tập rỗng, lỗi, forbidden, cost unknown | Mở từng state | Empty/Error/Forbidden/N/A phân biệt, 0 thật vẫn 0 |
| AC-RGOODS-042 / TC-RGOODS-042 | 123–125 | Snapshot kho/công nợ/sổ quỹ trước report | Xem, lọc, xuất, in | Không mutation nguồn; không đóng gate kỹ thuật |
| AC-RGOODS-043 / TC-RGOODS-043 | 051–062,073–074 | Fixture 10 mặt hàng ảnh 7 | Tính tổng | 267 bán, 47 trả, 220 ròng, 13.189.300 − 2.235.000 = 10.954.300 |
