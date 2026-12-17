# SCR-ORD-BOOK-001 — Danh sách và chi tiết Đặt hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0.1 giới hạn · 03/12/2026 · 63/63 quyết định xác nhận.

**Phạm vi:** Danh sách, bộ lọc, tìm kiếm, cấu hình cột, chi tiết inline hai tab và hợp đồng nghiệp vụ trung lập tồn kho. BOOK-002 (+ Đặt hàng) và BOOK-003 (Xử lý đơn hàng) có baseline riêng v1.0 giới hạn; không nằm trong phạm vi màn hình này. Không nghiệm thu production; không chạy ứng dụng. Kênh bán và Đối tác giao hàng loại khỏi Đặt hàng; hai tab lịch sử tài chính đã loại khỏi Hóa đơn không áp dụng sang Đặt hàng.

**Bằng chứng:** OBSERVED = ảnh; CONFIRMED = yêu cầu được người dùng xác nhận (kể cả quyết định hoãn); PENDING = chưa bật thao tác hoặc nguồn phụ thuộc. Chi tiết kỹ thuật như API, schema, thuật toán phân bổ và ma trận quyền chưa chốt.

## 1. Nguồn và giới hạn

| Ảnh | Tên file | Quan sát |
|---|---|---|
| 01 | image(20261203-072113).png | Danh sách rỗng, toolbar + Đặt hàng, Gộp đơn, Xuất file, cột, gear/help; 7 cột mặc định. |
| 02 | image(20261203-072124).png | Bộ lọc thời gian, trạng thái 3 chip đọc được và +1 khác, đối tác, thời gian giao, khu vực, thanh toán. |
| 03 | image(20261203-072143).png | Phần dưới bộ lọc: người tạo, người nhận đặt, kênh bán. |
| 04 | image(20261203-115411).png | Dropdown khu vực, danh sách tỉnh; không xác định cơ chế chọn nhiều. |
| 05 | image(20261203-115419).png | Dropdown tiền mặt, thẻ, chuyển khoản, ví; phiên bản shop chỉ hỗ trợ hai phương thức đã chốt. |
| 06 | image(20261203-115736).png | 25 checkbox cột; 7 mặc định. |
| 07 | image(20261203-115746).png | Tìm nâng cao thu gọn: mã phiếu, hàng, khách. |
| 08 | image(20261203-115754).png | Mở rộng thêm mã hóa đơn, vận đơn, ghi chú phiếu, ghi chú hàng. |
| 09 | image(20261203-120349).png | Inline tab Thông tin, phiếu tạm dù đã trả đủ; hai dòng số lượng dạng x/y. |
| 10 | image(20261203-120404).png | Tab Lịch sử thanh toán, một phiếu thu chuyển khoản có trạng thái Đã thanh toán. |

## 2. Bố cục, danh sách và tương tác

- Header Đặt hàng; thanh tìm mã phiếu đặt; icon tìm nâng cao. Toolbar theo thứ tự + Đặt hàng, Gộp đơn, Xuất file, cấu hình cột, bánh răng, trợ giúp. Hai màn tạo/xử lý và gộp chưa mở chức năng ghi dữ liệu. Bánh răng và trợ giúp Pending.
- Sidebar có cuộn, chứa ngày đặt, trạng thái, thời gian giao, khu vực, phương thức thanh toán, người tạo, người nhận đặt; bỏ đối tác và kênh bán. Bảng có checkbox chọn, sao cá nhân, 7 cột mặc định. Hàng chi tiết mở ngay dưới hàng chọn. Không cần route chi tiết riêng cho BOOK-001.
- Mới nhất theo ngày tạo; phân trang mặc định 20, chọn 10/20/50/100. Tie-break khi cùng timestamp là chi tiết kỹ thuật Pending. Chọn dòng qua các trang; đổi lọc/tìm kiếm xóa selection; chỉ export hiện tại, chưa bật gộp. Không gộp hoặc hủy hàng loạt theo suy đoán.
- Sao thuộc tài khoản; sao tiêu đề lọc các phiếu cá nhân. Cấu hình cột lưu riêng và ít nhất một cột. Khôi phục mặc định. Checkbox và sao là điều khiển, không tính vào 23 cột.
- Empty state: không tìm thấy kết quả theo bộ lọc; có cách chỉnh tìm kiếm. Loading/error/empty phân biệt (đề xuất UI bảo vệ tính đúng đắn, không khẳng định hành vi KiotViet). Không dùng số liệu cũ như kết quả mới khi lỗi nguồn.

### 2.1 Cột dữ liệu

25 cột tham chiếu, loại 2 cột Kênh bán và Đối tác giao hàng, còn 23; 7 cột mặc định. Các cột nguồn chưa chốt có thể giữ trong danh mục thiết kế nhưng không hiển thị số giả hoặc bật bộ lọc không có nguồn.

| Cột | Mặc định | Nguồn / lưu ý |
|---|---|---|
| Mã vận đơn | Ẩn | Liên kết giao hàng nội bộ; nguồn Pending |
| Mã đặt hàng | Bật | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Mã hóa đơn | Ẩn | Liên kết xử lý đơn; nguồn Pending |
| Thời gian | Bật | Ngày đặt |
| Thời gian tạo | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Ngày cập nhật | Ẩn | Thời gian cập nhật hệ thống; nguồn kỹ thuật |
| Thời gian giao hàng | Ẩn | Mốc chính xác Pending |
| Số ngày chờ | Ẩn | Công thức Pending, chưa bật khi chưa có nguồn |
| Mã KH | Bật | Khách lẻ có thể không có mã, khách lẻ được phép theo BOOK-D77 |
| Khách hàng | Bật | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Điện thoại | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Địa chỉ | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Khu vực | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Phường/Xã | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Ngày sinh | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Người nhận đặt | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Người tạo | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Ghi chú | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Tổng tiền hàng | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Giảm giá | Ẩn | Dữ liệu phiếu hoặc tham chiếu lịch sử; kiểm quyền |
| Khách cần trả | Bật | Giá trị phải trả của phiếu theo snapshot; không phải doanh thu đã thu |
| Khách đã trả | Bật | Tiền đã xác nhận thực thu liên kết; nghiệp vụ phân bổ Pending |
| Trạng thái | Bật | Không suy ra thanh toán từ trạng thái đơn |

## 3. Bộ lọc và tìm kiếm

| Nhóm | Hành vi | Trạng thái nguồn |
|---|---|---|
| Thời gian | Tháng này mặc định, tùy chỉnh; lọc ngày đặt, dùng FT-COMMON-001 | Xác nhận; timezone theo cấu hình shop |
| Trạng thái | Multi-select; bỏ hết = không giới hạn | Quan sát Phiếu tạm, Đang giao hàng, Hoàn thành, +1 khác chưa rõ; không suy diễn danh mục/default đủ 4 |
| Thời gian giao | Toàn thời gian mặc định, tùy chỉnh | Mốc dữ liệu chưa chốt |
| Khu vực giao | Dùng nguồn địa chỉ Khách hàng | Cấp địa chỉ và selector chi tiết Pending |
| Phương thức | Tiền mặt/chuyển khoản thực tế | Thẻ/ví thấy trong tham chiếu, ngoài triển khai ban đầu |
| Người tạo / Người nhận đặt | Độc lập, nhiều chọn, nhân viên ngừng hoạt động vẫn có nhãn | Nguồn Nhân viên/RBAC |

Tìm nhanh theo mã phiếu đặt. Popup thu gọn ba trường: mã phiếu đặt, mã/tên hàng, mã/tên/số điện thoại khách hàng. Mở rộng thêm mã hóa đơn, mã vận đơn, ghi chú phiếu, ghi chú hàng. Thu gọn không xóa điều kiện. OR trong một trường có nhiều thuộc tính; AND giữa các trường và nhóm lọc; kết quả một phiếu duy nhất, không nhân dòng vì nhiều hàng phù hợp. Không phân biệt hoa/thường và hỗ trợ tiếng Việt không dấu. Mã hóa đơn/vận đơn chỉ trả dữ liệu khi hợp đồng nguồn được tích hợp; không tạo liên kết giả.

## 4. Chi tiết inline

### 4.1 Thông tin

Header khách hoặc khách lẻ, mã phiếu, trạng thái. Người tạo bất biến, người nhận đặt dropdown theo quyền/trạng thái, ngày đặt (chưa chốt sửa), dự kiến giao tùy chọn, bảng giá snapshot, trạng thái chỉ chuyển hợp lệ. Không có Kênh bán và Chi nhánh trên UI. Ghi chú phiếu được sửa theo quyền/audit; nút Lưu không vượt phạm vi trường được phép; không bật sửa nghiệp vụ khi quy tắc còn thiếu.

Bảng hàng gồm mã, tên, số lượng, đơn giá, giảm giá, giá bán, thành tiền. Mã hàng/khách điều hướng chi tiết nếu có quyền. Số lượng x/y xuất hiện trong ảnh (2/0, 3/0), chưa gán nghĩa cho mẫu số; BOOK-003 vẫn giữ Pending. Tổng tiền lấy dữ liệu phiếu, không tính theo các dòng đang hiển thị một phần. Dùng nguyên tắc giá/giảm của Hóa đơn; chính sách phí giao, giảm và làm tròn chi tiết chưa chốt cho luồng tạo đặt hàng.

Ví dụ từ ảnh: 2×68.000 = 136.000; 3×67.000 = 201.000; tổng 337.000, giảm phiếu 10% = 33.700, tổng cộng 303.300. Khách đã trả 303.300 và trạng thái vẫn Phiếu tạm. Đây là quan sát, không xác minh thao tác chuyển trạng thái hoặc quy trình nhận tiền thực tế.

### 4.2 Lịch sử thanh toán

Bảng chỉ đọc: Mã phiếu thu, Thời gian, Người tạo, Phương thức, Trạng thái, Tiền thu/chi. Link mã chứng từ theo quyền. Mẫu ảnh có một chuyển khoản đã thanh toán 303.300. Không sửa trực tiếp lịch sử. Khả năng hiển thị, trạng thái, loại thu/chi khác, đối soát và xử lý hoàn tiền chờ Sổ quỹ/BOOK-003. Tab này được giữ cho Đặt hàng, không mở lại hai tab đã loại của Hóa đơn.

### 4.3 Ma trận thao tác

| Nút | Mục đích | Điều kiện / trạng thái |
|---|---|---|
| + Đặt hàng | Tạo phiếu | BOOK-002 v1.0 giới hạn |
| Gộp đơn | Gộp nhiều phiếu | Pending điều kiện khách, giá, cọc, liên kết; chưa bật |
| Hủy | Hủy phiếu | Pending cả trạng thái, tiền đã nhận và hóa đơn liên kết; không trừ/hoàn kho trực tiếp |
| Sao chép | Phiếu mới | Hàng và khách, không copy giao dịch tài chính; form tạo Pending |
| Xuất file | Danh sách hoặc chi tiết | Excel/CSV theo lựa chọn hoặc tập lọc, phân loại file/mẫu chi tiết Pending |
| Xử lý đơn hàng | Nghiệp vụ xử lý | BOOK-003 v1.0 giới hạn |
| Lưu | Chỉ trường được phép | Quyền và audit; ghi chú được chốt, các trường khác phụ thuộc vòng đời |
| Kết thúc | Chưa xác định | Pending, không bật |
| In | In phiếu | Mẫu và quy tắc Pending |

## 5. Tồn kho, nhu cầu và tài chính

- Tạo, sửa, hủy, kết thúc phiếu đặt không ghi biến động tồn, không khóa/giữ hàng, không ghi thẻ kho, không thay đổi giá vốn hoặc giá trị tồn. Không được gọi điều chỉnh kho thay cho xử lý đặt. Hóa đơn liên quan mới có thể phát sinh xuất kho theo quy tắc hóa đơn; với giao hàng thời điểm chính xác chưa chốt. Không ghi xuất kho từ cả hai nguồn.
- KH đặt là báo cáo nhu cầu chưa xử lý, công thức trạng thái/chuyển đổi/đơn vị chi tiết còn mở. Nếu dữ liệu chưa có thì hiển thị chưa có dữ liệu, không giả định 0. Có thể bán không trừ KH đặt. Trong phạm vi một kho và không có cơ chế giữ hàng khác đã chốt, dùng max(0, tồn thực tế theo đơn vị bán) khi biết tồn; vẫn hiển thị tồn âm ở trường Tồn. Quy tắc độ chính xác khi quy đổi còn phụ thuộc Product/Inventory. Ví dụ tồn 92, KH đặt 12: có thể bán 92, không phải 80. Đặt 20 khi tồn 10 chỉ cảnh báo tham khảo, không trừ tồn.
- Tiền đặt cọc/trả trước có thể một phần hoặc toàn bộ, độc lập trạng thái phiếu. Chỉ khi xác nhận thực nhận mới lập chứng từ liên kết; phiếu đặt chưa tự tạo doanh thu. Khi chuyển thành hóa đơn, tiền cọc chỉ phân bổ theo nghiệp vụ đủ điều kiện, không tạo phiếu thu mới cho khoản đã thu; Dashboard ghi nhận đúng BR-REV, không đếm hai lần. Cách định danh, phân bổ, chuyển một phần, hủy/hoàn tiền, tiền thừa và chính sách khách lẻ trả trước xem BOOK-002/003 và Sổ quỹ; các phần còn mở không tự chốt. Không coi chênh lệch phải trả và đã trả của phiếu đặt là công nợ hóa đơn đã phát sinh.
- Không bật nghiệp vụ tiền và các thao tác có phụ thuộc chưa hoàn thiện chỉ vì nút xuất hiện. Atomicity/idempotency, chống gửi trùng, cạnh tranh, audit và quyền API cần thiết kế/kiểm thử trước phát hành.

## 6. Quyết định xác nhận và truy vết

### A. Danh sách và thao tác chung

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D01 | Phân chia đặc tả | BOOK-001 danh sách/chi tiết; BOOK-002 tạo phiếu; BOOK-003 xử lý đơn. Hai màn sau chờ ảnh. | Đã xác nhận |
| BOOK-D02 | Sắp xếp | Ngày tạo mới nhất trước. | Đã xác nhận |
| BOOK-D03 | Phân trang | 20 mặc định, tùy chọn 10/20/50/100. | Đã xác nhận |
| BOOK-D04 | Đánh dấu sao | Theo tài khoản, không ảnh hưởng người khác. | Đã xác nhận |
| BOOK-D05 | Sao tiêu đề | Lọc các phiếu đã đánh dấu. | Đã xác nhận |
| BOOK-D06 | Checkbox | Xuất dữ liệu; chọn phiếu gộp chỉ khi nghiệp vụ gộp được chốt. | Đã xác nhận |
| BOOK-D07 | Selection | Giữ khi chuyển trang; xóa khi đổi lọc/tìm kiếm. | Đã xác nhận |
| BOOK-D08 | Inline | Chỉ mở một phiếu tại một thời điểm. | Đã xác nhận |
| BOOK-D09 | Cấu hình cột | Theo tài khoản; tối thiểu một cột; khôi phục mặc định. | Đã xác nhận |
| BOOK-D10 | Cột không làm | Loại Kênh bán và Đối tác giao hàng. | Đã xác nhận |
| BOOK-D11 | Bánh răng/trợ giúp | Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |

### B. Bộ lọc và tìm kiếm

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D12 | Thời gian | Mặc định Tháng này, lọc theo ngày đặt. | Đã xác nhận |
| BOOK-D13 | Bộ lọc ngày | Dùng chung FT-COMMON-001 và tùy chỉnh. | Đã xác nhận |
| BOOK-D14 | Trạng thái | Chọn nhiều; danh sách đầy đủ và vòng đời chờ BOOK-003. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D15 | Không chọn trạng thái | Hiện tất cả. | Đã xác nhận |
| BOOK-D16 | Thời gian giao hàng | Mặc định Toàn thời gian; nguồn thời gian chính xác Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D17 | Khu vực | Nguồn địa chỉ dùng chung Khách hàng. | Đã xác nhận |
| BOOK-D18 | Phương thức thanh toán | Tiền mặt, chuyển khoản trong phạm vi đầu. | Đã xác nhận |
| BOOK-D19 | Nhân viên | Người tạo và Người nhận đặt độc lập, chọn nhiều. | Đã xác nhận |
| BOOK-D20 | Nhân viên ngừng hoạt động | Vẫn hiện trong lọc lịch sử, có nhãn. | Đã xác nhận |
| BOOK-D21 | Bộ lọc không làm | Loại Kênh bán và Đối tác giao hàng. | Đã xác nhận |
| BOOK-D22 | Tìm nhanh | Theo mã phiếu đặt. | Đã xác nhận |
| BOOK-D23 | Tìm nâng cao | 7 trường: mã đặt, mã/tên hàng, mã/tên/điện thoại khách, mã hóa đơn, mã vận đơn, ghi chú, ghi chú hàng. | Đã xác nhận |
| BOOK-D24 | Quy tắc tìm | Dùng chung Hóa đơn: AND giữa trường, OR trong nhóm mã/tên/điện thoại; không phân biệt hoa thường, tiếng Việt không dấu; thu gọn giữ điều kiện. | Đã xác nhận |
| BOOK-D25 | Số ngày chờ | Giữ cột, công thức Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |

### C. Chi tiết

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D26 | Tab | Giữ Thông tin và Lịch sử thanh toán của Đặt hàng. | Đã xác nhận |
| BOOK-D27 | Trường không làm | Loại Chi nhánh và Kênh bán trong chi tiết. | Đã xác nhận |
| BOOK-D28 | Người tạo | Hệ thống ghi, bất biến. | Đã xác nhận |
| BOOK-D29 | Người nhận đặt | Chỉnh sửa theo trạng thái và quyền. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D30 | Dự kiến giao | Được để trống. | Đã xác nhận |
| BOOK-D31 | Ngày đặt | Quy tắc sửa chờ BOOK-002. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D32 | Trạng thái | Chỉ chuyển hợp lệ, chưa chốt sơ đồ chuyển. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D33 | Bảng giá | Lưu bảng giá và giá bán lịch sử. | Đã xác nhận |
| BOOK-D34 | Điều hướng | Mã hàng/khách mở chi tiết tương ứng nếu có quyền. | Đã xác nhận |
| BOOK-D35 | Số lượng x/y | Ý nghĩa chính xác Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D36 | Ghi chú | Chỉnh sửa theo quyền, audit. | Đã xác nhận |
| BOOK-D37 | Tiền và giảm giá | Tái sử dụng công thức Hóa đơn. | Đã xác nhận |
| BOOK-D38 | Lịch sử thanh toán | Chỉ đọc lịch sử chứng từ. | Đã xác nhận |
| BOOK-D39 | Mã phiếu thu | Mở chứng từ nếu có quyền. | Đã xác nhận |

### D. Tồn kho và tài chính

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D40 | Tạo phiếu | Không đổi tồn kho. | Đã xác nhận |
| BOOK-D41 | Sửa/hủy/kết thúc | Không điều chỉnh tồn trực tiếp. | Đã xác nhận |
| BOOK-D42 | Giá vốn và giá trị tồn | Không đổi. | Đã xác nhận |
| BOOK-D43 | Giữ hàng | Không giữ hoặc khóa tồn. | Đã xác nhận |
| BOOK-D44 | Tổng KH đặt | Theo dõi nhu cầu chưa xử lý riêng; công thức theo trạng thái Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D45 | Có thể bán | Không trừ lượng khách đặt khỏi tồn có thể bán. | Đã xác nhận |
| BOOK-D46 | Đặt vượt tồn | Cho phép, cảnh báo tham khảo. | Đã xác nhận |
| BOOK-D47 | Xuất kho | Chỉ theo nghiệp vụ hóa đơn liên quan; giao hàng còn Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D48 | Doanh thu | Phiếu đặt đơn thuần không ghi nhận doanh thu bán hàng. | Đã xác nhận |
| BOOK-D49 | Trả trước | Cho phép đặt cọc một phần hoặc trả trước toàn bộ. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D50 | Trạng thái thanh toán | Độc lập trạng thái đơn. | Đã xác nhận |
| BOOK-D51 | Tiền thực nhận | Tạo chứng từ tài chính liên kết khi đã xác nhận nhận tiền. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D52 | Phân bổ tiền cọc | Chuyển sang hóa đơn không thu/tạo phiếu thu trùng. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D53 | Hoàn tiền cọc | Chi tiết Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |

### E. Thao tác

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D54 | + Đặt hàng | Chờ ảnh BOOK-002. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D55 | Xử lý đơn hàng | Chờ ảnh BOOK-003. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D56 | Gộp đơn | Điều kiện và nghiệp vụ Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D57 | Hủy | Chính sách tiền đã nhận/hóa đơn liên kết Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D58 | Sao chép | Phiếu mới từ hàng và khách; không sao chép giao dịch tài chính. | Đã xác nhận |
| BOOK-D59 | Lưu | Chỉ các trường được phép. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D60 | Kết thúc | Ý nghĩa, điều kiện Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D61 | Xuất file | Excel/CSV, chọn dòng hoặc toàn bộ tập lọc. | Đã xác nhận |
| BOOK-D62 | In | Trong phạm vi; mẫu Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D63 | Phân quyền | Tách xem, tạo, sửa, xử lý, hủy, gộp và nhận tiền. | Đã xác nhận; chi tiết/phụ thuộc mở |

## 7. Các điều kiện phát hành và điểm chưa chốt

Danh mục trạng thái đầy đủ, vòng đời, ngày giao thực tế, số ngày chờ, x/y, tạo/xử lý, gộp/hủy/kết thúc, nhận tiền và chuyển cọc/hoàn tiền, công thức nhu cầu KH đặt, mẫu xuất/in, RBAC và kỹ thuật. Không yêu cầu bổ sung ảnh ngoài hai màn đã hẹn; các ảnh thiếu ghi Pending. Chỉ chốt phạm vi danh sách/chi tiết và hợp đồng kho, không chốt toàn bộ Đặt hàng hoặc Đơn hàng.

## 8. Tài liệu liên quan

- [Reference](../../../01-reference-analysis/don-hang/dat-hang/reference-notes.md)
- [Feature](../../../03-feature-specs/don-hang/dat-hang/booking-features.md)
- [BR](../../../04-business-rules/booking-rules.md)
- [Flow](../../../05-user-flows/don-hang/dat-hang/booking-flow.md)
- [AC/TC](../../../06-testing/don-hang/dat-hang/booking-ac-tc.md)
- [Review](../../../07-management/reviews/booking-list-review-v1.0.md)
- [Tạo hóa đơn (quy tắc khả dụng cập nhật)](../hoa-don/SCR-ORD-INV-002.md)
- [Dependency Register](../../../07-management/dependency-register.md)


## Cập nhật v1.0.1 — 03/12/2026
BOOK-D64–115 đã xác nhận; [BOOK-002](SCR-ORD-BOOK-002.md) và [BOOK-003](SCR-ORD-BOOK-003.md) thay phần chờ ảnh ở D01/54/55. Cột Khách cần trả ở danh sách là tổng nghĩa vụ V; Khách đã trả P là khoản thực nhận hợp lệ; màn xử lý hiển thị còn phải trả V−P. Khách lẻ được phép đặt; phiếu giao yêu cầu người nhận. Số lượng x/y và vòng đời đầy đủ còn Pending. Nút xử lý/mở tab và lưu không ghi kho; chỉ hóa đơn hợp lệ ghi nhận theo sự kiện tương ứng. Không đổi tab tài chính Hóa đơn.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
