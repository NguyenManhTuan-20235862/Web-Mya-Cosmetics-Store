# Acceptance Criteria / Test Cases — Báo cáo khách hàng

Thiết kế AC/TC, chưa thực thi trên ứng dụng. Test 3 UI Pending chỉ áp dụng khi gate được đóng.

| ID | RCUST-D | Given / When | Then |
|---|---|---|---|
| AC-RCUST-001 / TC-RCUST-001 | 001–012 | Mở menu với quyền xem | Biểu đồ/Bán hàng mặc định, 4 mục, 3 UI gate; không chức năng ngoài scope |
| AC-RCUST-002 / TC-RCUST-002 | 013–018 | Tuần này và ngày bắt đầu lớn hơn kết thúc | Tuần thứ Hai–Chủ nhật VN; từ chối khoảng lỗi |
| AC-RCUST-003 / TC-RCUST-003 | 019–022 | Tìm mã/tên có dấu hoặc không dấu/SĐT, để trống, Khách lẻ | Kết quả đúng điều kiện và bucket riêng |
| AC-RCUST-004 / TC-RCUST-004 | 023–024 | Chọn bộ lọc rồi đổi mode, thu gọn sidebar | Giữ lọc tương thích |
| AC-RCUST-005 / TC-RCUST-005 | 025–029 | Hai khách trùng tên, đổi tên, inactive | Hai ID riêng, không tách lịch sử; inactive vẫn xuất hiện |
| AC-RCUST-006 / TC-RCUST-006 | 030–032 | Ba hóa đơn khách lẻ | Một bucket, không tạo hồ sơ giả |
| AC-RCUST-007 / TC-RCUST-007 | 033–034 | Khách chỉ trả 100k, khách không giao dịch | Khách trả xuất hiện âm, khách không giao dịch không hiện |
| AC-RCUST-008 / TC-RCUST-008 | 035–041 | 12 khách, hai người bằng doanh thu | 10 thanh giảm dần, tie ổn định |
| AC-RCUST-009 / TC-RCUST-009 | 038–039 | 4 đối tượng | 4 thanh, không pad |
| AC-RCUST-010 / TC-RCUST-010 | 042–044 | Hover và lọc, một khách 0 và một âm | Số chính xác, không mất 0/âm; chart đổi, không export riêng |
| AC-RCUST-011 / TC-RCUST-011 | 045–049 | Fixture 4 đối tượng | 5 cột, ngày lập/kỳ/shop, tổng 13.189.300 − 2.235.000 = 10.954.300 |
| AC-RCUST-012 / TC-RCUST-012 | 050–052 | 25 khách qua nhiều trang | Tổng 25; không top10 giới hạn, thứ tự giảm dần |
| AC-RCUST-013 / TC-RCUST-013 | 053–055 | Giá trị trả 759k và khách lẻ | Hiển thị dương, không trừ âm; link thật theo quyền, hành vi chi tiết Pending |
| AC-RCUST-014 / TC-RCUST-014 | 056–059 | Bán ngày A thanh toán B, phiếu đặt/hủy | Báo cáo ngày A nếu đủ điều kiện, không phiếu đặt/hủy; Dashboard theo basis riêng |
| AC-RCUST-015 / TC-RCUST-015 | 060–061 | Giá hiện tại thay đổi sau bán | Lấy snapshot cũ và phân bổ hợp lệ |
| AC-RCUST-016 / TC-RCUST-016 | 062–064 | Trả 759k, đổi hàng 39k, hoàn 720k | Không coi 720k là giá trị trả; hai sự kiện hợp lệ không double count, giữ gate RET-002 |
| AC-RCUST-017 / TC-RCUST-017 | 063–065 | Phí thu hộ 30k, cùng tập giao dịch giữa 3 báo cáo | Loại ship thu hộ; tổng thuần khớp khi cùng basis |
| AC-RCUST-018 / TC-RCUST-018 | 066–073 | DT 1 triệu, cost xuất 700k, hoàn 100k | Cost ròng 600k, LN 400k, tỷ suất 40%; âm hợp lệ |
| AC-RCUST-019 / TC-RCUST-019 | 067–069 | Giá vốn hiện tại đổi | Giữ cost lịch sử và hoàn nhập đúng nguồn |
| AC-RCUST-020 / TC-RCUST-020 | 072–075 | DT 0/âm, cost thiếu | Tỷ suất N/A; thiếu cost không 0, không tính payroll |
| AC-RCUST-021 / TC-RCUST-021 | 076–080 | Nợ đầu 300k, tăng 500k, giảm 200k | Nợ cuối 600k; đầu trước kỳ, ledger canonical |
| AC-RCUST-022 / TC-RCUST-022 | 081–083 | Hóa đơn, receipt cashbook, phân bổ cùng payment | Một biến động thanh toán, không tạo tiền lần hai |
| AC-RCUST-023 / TC-RCUST-023 | 084–086 | Cọc, khoản chưa phân bổ, điều chỉnh/hủy | Theo ledger nguồn, không tự coi doanh thu, không ghi đè |
| AC-RCUST-024 / TC-RCUST-024 | 087–090 | Nợ đầu -200k không phát sinh và nợ 0 | Giữ dấu, có dư đầu vẫn hiện; không nút thanh toán/QR/chiết khấu |
| AC-RCUST-025 / TC-RCUST-025 | 091–096 | Một khách bán 4, trả 1 SKU | SL ròng 3, giá trị theo khách/SKU/ĐVT |
| AC-RCUST-026 / TC-RCUST-026 | 097–100 | ĐVT hộp/lẻ có factor lịch sử, SKU inactive | Quy đổi đúng, không cộng ĐVT bất tương thích, đối soát tiền |
| AC-RCUST-027 / TC-RCUST-027 | 101–107 | Nhiều trang, đổi orientation, export Excel/PDF/in | Chỉ report export; toàn tập, snapshot chung, số đúng kiểu, zoom |
| AC-RCUST-028 / TC-RCUST-028 | 108–111 | Staff không quyền lợi nhuận/công nợ hoặc export | Backend từ chối, không gửi field/tổng/tooltip nhạy cảm |
| AC-RCUST-029 / TC-RCUST-029 | 112–114 | Xuất nhạy cảm; rỗng/lỗi/forbidden/N/A | Audit; phân biệt các trạng thái và 0 thật |
| AC-RCUST-030 / TC-RCUST-030 | 115 | So sánh kho, hóa đơn, sổ quỹ, ledger trước/sau xem và export | Không mutation nguồn |
