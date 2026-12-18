# Chặng 76: Nghiệm thu Quản lý tiền tệ

Mốc phạm vi: [Chặng 74](stage-74-currency-audit.md); giao diện Chặng 75 ở commit `eedff44`. PR duy nhất cho 74–76. Không merge, deploy hoặc chạy với dữ liệu thật trong bước này.

## Thay đổi và đối chiếu

- `/settings/currency` chỉ mở cho Admin từ Thiết lập hoặc URL trực tiếp; Staff và người chưa đăng nhập không thấy trang. Tìm có dấu/không dấu, hỗ trợ bàn phím và bé ngang 390 px. Ví dụ cố định, không cấu hình riêng/ghi dữ liệu, không mở tỷ giá hoặc ngoại tệ. Không phát sinh API cấu hình; API-03 không đổi.
- Hàng hóa/thẻ kho, bảng giá, Nhập hàng, Trả hàng nhập, lịch sử NCC và Kiểm kho giữ đúng ý nghĩa từng trường. Tổng và giá bán nguyên, đơn giá nhập/WAC giữ tối đa 6 số lẻ, phân biệt null với 0, số âm có dấu trừ. Giữ nguyên parser, lượng, hệ số, tỷ lệ, thời điểm tính và điểm làm tròn. Riêng giá trị chênh lệch Kiểm kho vẫn dùng HALF_UP khi hiển thị như trước; XLSX đọc giá trị chính xác từ snapshot.
- Xuất XLSX Kiểm kho: ba cột giá trị xuất ô số nếu vừa 15 chữ số có nghĩa, dùng chuỗi chính xác nếu Excel không thể lưu nguyên giá trị. Không đưa qua JS Number để xuất decimal; giữ ô trống, mã có số 0 đầu, CSV và bộ lọc/quyền xuất hiện tại. Kiểm XML của Nhập hàng/Trả hàng nhập với số 16 chữ số: giữ văn bản để không mất chữ số, không làm tròn. Không thay kiểu các cột không phải tiền.
- Không sửa migration, công thức HALF_UP/WAC, cách phân bổ giảm giá, lịch sử công nợ/tồn/Sổ quỹ, PDF renderer hay giá website. Ca PDF cũ và mới dùng snapshot trên DB thử, không kết xuất lại chứng từ thật.

## Cổng nghiệm thu

- Unit (61 ca đạt), lint, typecheck và build đạt: định dạng tiền nguyên/decimal (bao gồm số lớn, giá 0, âm dưới một đồng); Excel giữ decimal chính xác, fallback văn bản và CSV không đổi.
- Chromium UI: kiểm route, tìm kiếm, màn nhỏ, Staff/người chưa đăng nhập; hồi quy Thiết lập Mua hàng, Bảng giá, Nhập hàng, Giá vốn và Kiểm kho. UI test dùng fixture phiên, không phải đăng nhập thật trên website.
- PostgreSQL 18 thử (28 ca đạt): `receipt-workspace-post`, `purchase-return-post`, `stocktake-finalization`, `receipt-directory-export`, `purchase-return-export`, `stocktake-files`, `store-branding`, `price-list-workspace`. PDF qua Chromium và kho tệp fixture; không dùng dữ liệu production. Chờ CI cho bộ đầy đủ trên GitHub.
- FE-30 và phần hồi quy TEST-10 trong phạm vi trên sẵn sàng review. BE-33 chưa xác nhận khớp mọi cột với ADR: giá bán vẫn BIGINT có giới hạn, đơn giá nhập vẫn numeric chưa khóa typmod; chỉ xử lý trong việc schema riêng sau khi kiểm dữ liệu và làm rõ khả năng rollback. Các màn Khách hàng, COD, Báo cáo, Sổ quỹ chưa nối thật không nằm trong nghiệm thu này.
