# Trả hàng nhập · Chặng 49–53 · Kiểm chứng local

## Kết quả

- **49:** Danh sách nguồn theo quyền chỉ lấy phiếu nhập hoàn thành có nhà cung cấp ổn định, ảnh chụp dữ liệu dòng khớp dữ liệu gốc và giao dịch nhập kho tương ứng. Dòng trả gắn bằng ID; tên/mã/đơn vị lịch sử không đổi. Phiếu legacy hoặc có nguồn/đối soát thiếu không được ghi trả theo luồng mới. Tạo ba quyền riêng xem/tạo/hoàn thành, chưa cấp cho Staff mặc định.
- **50:** Mua hàng → Trả hàng nhập hoặc mở từ chi tiết phiếu nhập. F3 tìm trong phiếu gốc theo mã/tên/barcode có quyền; chỉ chọn các dòng nguồn. Mã THN cấp một lần. Lưu, sửa, hủy có lý do, sao chép nháp và sửa riêng ghi chú sau hoàn thành theo quyền/audit; không giữ chỗ tồn. Danh sách và một khối chi tiết mở theo quyền, tìm nâng cao, phân trang và bộ lọc ngày/người/trạng thái. Bộ lọc người và trạng thái hiện chọn một mỗi trường, không áp đặt tháng hiện tại lên mọi bản nháp.
- **51:** Tính tiền trả lũy kế từ giá trị nhập ròng; ba lần của ví dụ 100.000/3 cho 33.333 + 33.334 + 33.333. Khóa nguồn và kiểm lại lượng còn trả, gộp kiểm tra tồn cùng SKU, xuất bằng hệ số gốc và giá vốn hiện tại; không sửa giá bán, giá nhập cuối hay phiếu nhập. Gửi lại cùng yêu cầu trả cùng kết quả. Thẻ kho liên kết phiếu trả thực khi người xem có quyền.
- **52:** Với nguồn đã đối soát, ghi giảm công nợ có dấu cùng giao dịch ghi kho. Nếu phần ghi công nợ lỗi, toàn bộ phải hoàn tác. Hồ sơ nhà cung cấp đọc lịch sử phiếu trả đã hoàn thành theo quyền. Không xem sổ phát sinh cục bộ là số dư lịch sử đầy đủ; chưa bật ghi nhận tiền hoàn bằng phiếu thu hoặc chuyển khoản vì chưa có số dư phải thu và số dư đầu kỳ được đối soát. Không tự phát sinh tiền hay doanh thu.
- **53:** Cấu hình 13 cột và sao theo từng tài khoản, chọn qua trang, xuất Excel/CSV theo quyền, in từ phiếu đã hoàn thành (không tự in). Tải mẫu Excel theo đúng phiếu nhập gốc, nhập tệp chỉ vào nháp chưa có dòng hàng, có xem trước và báo lỗi. Từ chối dòng khác nguồn, trùng ID, lượng vượt, công thức/macro và tệp ngoài mẫu; không ghi kho hoặc tự lưu khi áp tệp.

## Kiểm chứng và giới hạn

- Kết quả: 27/27 UI Chromium, 27/27 tích hợp/đơn vị và 1/1 E2E trình duyệt trên API/PostgreSQL thử. TypeScript, ESLint theo phạm vi, diff check và build production local đạt.

- Ca trình duyệt trên API + PostgreSQL thử: mở phiếu trả từ chi tiết phiếu nhập, tải mẫu XLSX, từ chối trả quá lượng rồi xem trước tệp hợp lệ, lưu nháp không thay đổi tồn, hoàn thành, gửi lại cùng yêu cầu chỉ tạo một lần xuất kho, kiểm liên kết thẻ kho, tải CSV và đi từ lịch sử NCC đến đúng phiếu.
- Ca tích hợp gồm cạnh tranh cùng nguồn, giá trị lũy kế, không dùng giá nhập gốc thay giá vốn xuất, rollback kho khi ghi công nợ lỗi, phiếu nguồn đã trả đủ tiền không tự tạo phiếu thu, từ chối nguồn không đủ dữ liệu, phân quyền và xuất tệp đúng tập.
- Không chạy migration 029–031 trên dữ liệu thật, không triển khai lên máy chủ và chưa nghiệm thu chủ shop.
