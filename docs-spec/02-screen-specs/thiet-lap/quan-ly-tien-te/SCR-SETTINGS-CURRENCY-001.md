# SCR-SETTINGS-CURRENCY-001 — Thiết lập Quản lý tiền tệ

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn · tích hợp v1.8 · 06/12/2026**

Chủ dự án đã xác nhận toàn bộ 60 đề xuất trong session; 5 mục Pending giữ nguyên. Mã SCR là mã quản lý tài liệu đề xuất do TXT chưa cấp mã màn hình. Không coi đây là lần kiểm chứng ảnh KiotViet.

Nguồn: [TXT gốc — nguyên byte](../../../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-tien-te-source.txt). Dòng TXT đánh số từ 1; Draft/PROPOSED và tiến độ cũ trong TXT là lịch sử trước xác nhận. [Tham chiếu v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-tien-te.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Phạm vi và tiền tệ mặc định (01–10)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Chỉ chủ shop được truy cập trang thiết lập này. | 63 |
| 02 | Chỉ sử dụng Đồng Việt Nam (VND). | 64 |
| 03 | Tiền tệ mặc định được khởi tạo khi tạo hệ thống. | 65 |
| 04 | Không cho phép thay đổi tiền tệ mặc định. | 66 |
| 05 | Bỏ dropdown lựa chọn các loại tiền tệ khác. | 67 |
| 06 | Bỏ chức năng Thêm ngoại tệ. | 68 |
| 07 | Bỏ chức năng cập nhật tỷ giá. | 69 |
| 08 | Không tích hợp API tỷ giá ngoại tệ. | 70 |
| 09 | Không hỗ trợ thanh toán bằng ngoại tệ trong phiên bản hiện tại. | 71 |
| 10 | Không làm lịch sử thay đổi tỷ giá riêng. | 72 |

### Định dạng tiền tệ (11–22)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 11 | Cho phép thiết lập số chữ số thập phân tối đa từ 0 đến 4 khi hiển thị giá. | 76 |
| 12 | Mặc định hiển thị 0 chữ số thập phân. | 77 |
| 13 | Sử dụng định dạng tiền tệ Việt Nam. | 78 |
| 14 | Sử dụng dấu chấm để phân cách hàng nghìn, ví dụ 150.000. | 79 |
| 15 | Sử dụng dấu phẩy để phân cách phần thập phân, ví dụ 150.000,25. | 80 |
| 16 | Sử dụng ký hiệu ₫ hoặc VND tùy vị trí hiển thị. | 81 |
| 17 | Trong bảng dữ liệu có tiêu đề đơn vị tiền tệ thì không cần lặp ký hiệu trên từng ô. | 82 |
| 18 | Các giá trị âm hiển thị dấu trừ phía trước. | 83 |
| 19 | Giá trị bằng 0 hiển thị là 0. | 84 |
| 20 | Không hiển thị các chữ số 0 thập phân dư thừa. | 85 |
| 21 | Có ví dụ xem trước khi thay đổi định dạng. | 86 |
| 22 | Không sử dụng cách viết rút gọn như 150k hoặc 1,5tr trong chứng từ; chỉ sử dụng trên trục biểu đồ khi cần. | 87 |

### Tính toán, làm tròn và lưu trữ (23–36)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 23 | Backend sử dụng kiểu Decimal hoặc Numeric cho dữ liệu tiền tệ. | 92 |
| 24 | Không sử dụng Float hoặc Double để lưu trữ và tính toán tiền trực tiếp. | 93 |
| 25 | Giá bán thực tế và giá bán trong bảng giá sử dụng VND nguyên. | 94 |
| 26 | Giá vốn trung bình được phép có phần thập phân trong dữ liệu nội bộ. | 95 |
| 27 | Giá vốn nội bộ lưu tối thiểu 6 chữ số thập phân; độ chính xác cuối cùng xác định trong đặc tả kỹ thuật. | 96 |
| 28 | Không làm tròn giá vốn nội bộ chỉ vì giao diện đang hiển thị 0 chữ số thập phân. | 97 |
| 29 | Giá trị thực thu, thực chi, công nợ và thanh toán được làm tròn đến 1 VND. | 98 |
| 30 | Làm tròn tiền tại điểm xác định trong từng nghiệp vụ theo quy tắc thống nhất, không làm tròn lặp lại tùy tiện. | 99 |
| 31 | Làm tròn thông thường theo nguyên tắc HALF_UP; ví dụ 100,5 thành 101. | 100 |
| 32 | Khi phân bổ giảm giá hóa đơn, tổng giá trị phân bổ phải bằng chính xác tổng giảm giá ban đầu. | 101 |
| 33 | Phần chênh lệch do làm tròn khi phân bổ phải được xử lý theo quy tắc cố định, có thể tái lập. | 102 |
| 34 | Không sử dụng giá vốn đã làm tròn trên giao diện để tính lại lợi nhuận. | 103 |
| 35 | Thay đổi định dạng hiển thị không làm thay đổi giá trị tiền đã lưu trong cơ sở dữ liệu. | 104 |
| 36 | Không tự động tính lại giá vốn, công nợ, doanh thu hoặc hóa đơn lịch sử khi đổi định dạng. | 105 |

### Áp dụng cho các module liên quan (37–48)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 37 | Áp dụng định dạng chung cho giá bán và giá vốn tại Hàng hóa. | 109 |
| 38 | Áp dụng cho Thiết lập giá. | 110 |
| 39 | Áp dụng cho giá trị chênh lệch tại Kiểm kho. | 111 |
| 40 | Áp dụng cho Nhập hàng và Trả hàng nhập. | 112 |
| 41 | Áp dụng cho Đặt hàng, Hóa đơn và Trả hàng. | 113 |
| 42 | Áp dụng cho tiền COD và phí vận chuyển. | 114 |
| 43 | Áp dụng cho công nợ khách hàng và nhà cung cấp. | 115 |
| 44 | Áp dụng cho Sổ quỹ, phiếu thu và phiếu chi. | 116 |
| 45 | Áp dụng cho trang Tổng quan và các Báo cáo. | 117 |
| 46 | Áp dụng cho Mẫu in, nhưng số tiền thanh toán thực tế vẫn là VND nguyên. | 118 |
| 47 | File Excel xuất ra lưu giá trị tiền dưới dạng số, không phải chuỗi văn bản. | 119 |
| 48 | Không áp dụng thiết lập tiền tệ cho số lượng hàng hóa, tỷ lệ phần trăm hoặc hệ số quy đổi đơn vị tính. | 120 |

### Lưu thiết lập và phân quyền (49–60)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 49 | Thông tin thiết lập tiền tệ được lưu tập trung ở cấp cửa hàng. | 124 |
| 50 | Tất cả nhân viên sử dụng chung một cấu hình tiền tệ. | 125 |
| 51 | Không cho phép mỗi nhân viên tự thiết lập định dạng khác nhau. | 126 |
| 52 | Khi thay đổi số chữ số thập phân, hiển thị giá trị xem trước. | 127 |
| 53 | Có nút Lưu thay đổi, không tự lưu ngay khi chọn. | 128 |
| 54 | Có nút Bỏ qua để trở về thiết lập hiện tại. | 129 |
| 55 | Cảnh báo nếu rời trang khi chưa lưu. | 130 |
| 56 | Sau khi lưu, các màn hình đang mở cập nhật định dạng khi tải lại dữ liệu, không yêu cầu đăng nhập lại. | 131 |
| 57 | Backend kiểm tra quyền chủ shop khi cập nhật cấu hình. | 132 |
| 58 | Ghi nhận giá trị trước và sau khi thay đổi vào Lịch sử thao tác. | 133 |
| 59 | Ghi nhận người thực hiện và thời gian cập nhật. | 134 |
| 60 | Nếu lưu thất bại, giữ nguyên thiết lập đang được áp dụng và thông báo lỗi. | 135 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| PENDING-01 | Danh sách lựa chọn thập phân thực tế trong dropdown của KiotViet. | Pending | 173 |
| PENDING-02 | Giao diện và thông báo khi lưu thay đổi định dạng trên KiotViet. | Pending | 174 |
| PENDING-03 | Precision và Scale chính xác của từng trường tiền tệ trong database. | Pending | 175 |
| PENDING-04 | Quy tắc định dạng chi tiết trong từng mẫu in. | Pending | 176 |
| PENDING-05 | Xử lý giá vốn khi tồn kho âm, tiếp tục theo dependency của module Hàng hóa. | Pending | 177 |

## 3. Tích hợp và giới hạn

Câu 02–10: chỉ VND. Câu 11–22: định dạng hiển thị 0–4 chữ số, mặc định 0. Câu 23–36: Decimal/Numeric, giá bán và thực thu/chi/công nợ/thanh toán VND nguyên; giá vốn nội bộ tối thiểu 6 chữ số thập phân, HALF_UP, bảo toàn tổng phân bổ. Precision/Scale chính xác, điểm làm tròn theo nghiệp vụ, cách định dạng mẫu in và tồn âm lịch sử vẫn cần giải quyết theo nguồn; không suy ra hợp đồng kỹ thuật hoàn chỉnh. Câu 48: không áp dụng cho số lượng, tỷ lệ, hệ số UOM.

[SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md) · [Dependency Register](../../../07-management/dependency-register.md). Không tự đóng Pending; chưa kiểm thử ứng dụng.

## 4. Feature ID có trong nguồn

| Mã | Tên chức năng |
|---|---|
| FT-SET-CURRENCY-001 | Quản lý tiền tệ mặc định |
| FT-SET-CURRENCY-002 | Thiết lập định dạng tiền tệ |
| FT-SET-CURRENCY-003 | Quy tắc độ chính xác và làm tròn |
| FT-SET-CURRENCY-004 | Áp dụng định dạng trên toàn hệ thống |
| FT-SET-CURRENCY-005 | Phân quyền và lịch sử thay đổi |
