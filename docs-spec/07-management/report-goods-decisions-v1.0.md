# Quyết định — Báo cáo hàng hóa v1.0

05/12/2026: chủ dự án đồng ý cả 125 đề xuất và 6 phương án; ảnh thiếu để Pending. CONFIRMED là phê duyệt phạm vi/nguyên tắc, không phải chứng nhận triển khai.

## A. Phạm vi và giao diện

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D001 | Sử dụng mã màn hình SCR-REPORT-004. | CONFIRMED |
| RGOODS-D002 | Thuộc module MOD-REPORT. | CONFIRMED |
| RGOODS-D003 | Hỗ trợ hai chế độ Biểu đồ và Báo cáo. | CONFIRMED |
| RGOODS-D004 | Mặc định mở chế độ Biểu đồ. | CONFIRMED |
| RGOODS-D005 | Mặc định Mối quan tâm là Bán hàng. | CONFIRMED |
| RGOODS-D006 | Giữ cả 5 mối quan tâm đã quan sát được. | CONFIRMED |
| RGOODS-D007 | Các mối quan tâm khác nếu có, chưa quan sát được, để Pending. | CONFIRMED — giữ Pending |
| RGOODS-D008 | Giao diện chi tiết Lợi nhuận để Pending. | CONFIRMED — giữ Pending |
| RGOODS-D009 | Giao diện chi tiết Giá trị kho để Pending. | CONFIRMED — giữ Pending |
| RGOODS-D010 | Giao diện chi tiết Xuất nhập tồn và Xuất nhập tồn chi tiết để Pending. | CONFIRMED — giữ Pending |
| RGOODS-D011 | Tái sử dụng Report Viewer, Report Chart và sidebar bộ lọc. | CONFIRMED |
| RGOODS-D012 | Không làm banner quảng cáo, Kênh bán, Đối tác giao hàng và bộ lọc Chi nhánh. | CONFIRMED |

## B. Bộ lọc

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D013 | Thời gian mặc định là Tuần này đối với Bán hàng. | CONFIRMED |
| RGOODS-D014 | Tuần được tính từ thứ Hai đến Chủ nhật. | CONFIRMED |
| RGOODS-D015 | Sử dụng Date Filter chung của module Báo cáo. | CONFIRMED |
| RGOODS-D016 | Hỗ trợ khoảng thời gian tùy chỉnh. | CONFIRMED |
| RGOODS-D017 | Sử dụng múi giờ Việt Nam. | CONFIRMED |
| RGOODS-D018 | Tìm hàng hóa theo mã, tên hàng hoặc SKU. | CONFIRMED |
| RGOODS-D019 | Tìm kiếm không phân biệt chữ hoa, chữ thường và dấu tiếng Việt. | CONFIRMED |
| RGOODS-D020 | Bộ lọc Loại hàng để Pending do chưa có ảnh dropdown. | CONFIRMED — giữ Pending |
| RGOODS-D021 | Nhóm hàng sử dụng cây danh mục hiện có. | CONFIRMED |
| RGOODS-D022 | Hỗ trợ chọn nhiều nhóm, tìm kiếm, mở rộng nhóm con, chọn tất cả và áp dụng. | CONFIRMED |
| RGOODS-D023 | Chọn nhóm cha bao gồm các nhóm con. | CONFIRMED |
| RGOODS-D024 | Các điều kiện trong cùng nhóm lọc kết hợp OR, giữa các nhóm lọc kết hợp AND. | CONFIRMED |
| RGOODS-D025 | Giữ bộ lọc tương thích khi chuyển giữa các kiểu hiển thị và mối quan tâm. | CONFIRMED |

## C. Gộp hàng hóa

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D026 | Gộp hàng hóa cùng loại mặc định không chọn. | CONFIRMED |
| RGOODS-D027 | Khi không gộp, thống kê riêng từng SKU và đơn vị bán phù hợp. | CONFIRMED |
| RGOODS-D028 | Khi gộp, sử dụng Product ID, không dựa vào tên giống nhau. | CONFIRMED |
| RGOODS-D029 | Chỉ cộng số lượng của các đơn vị tương thích hoặc có quy đổi hợp lệ. | CONFIRMED |
| RGOODS-D030 | Sử dụng hệ số quy đổi lịch sử của giao dịch nếu có. | CONFIRMED |
| RGOODS-D031 | Đơn vị không tương thích phải hiển thị riêng. | CONFIRMED |
| RGOODS-D032 | Gộp hàng hóa không làm thay đổi tổng doanh thu và giá trị trả. | CONFIRMED |
| RGOODS-D033 | Gộp theo nhóm hàng chỉ xuất hiện ở chế độ Báo cáo của mục Bán hàng đã quan sát. | CONFIRMED |
| RGOODS-D034 | Cho phép bật đồng thời hai checkbox gộp. | CONFIRMED |
| RGOODS-D035 | Hàng chưa có nhóm được đưa vào Chưa phân nhóm. | CONFIRMED |
| RGOODS-D036 | Không tính trùng hàng hóa thuộc nhiều nhóm. | CONFIRMED |
| RGOODS-D037 | Tái sử dụng quy tắc gộp từ Báo cáo đặt hàng, giữ Pending hợp đồng chọn nhóm đại diện. | CONFIRMED — giữ Pending |

## D. Hai biểu đồ Top 10

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D038 | Hiển thị hai biểu đồ thanh ngang trong mục Bán hàng. | CONFIRMED |
| RGOODS-D039 | Biểu đồ doanh thu hiển thị phía trên. | CONFIRMED |
| RGOODS-D040 | Biểu đồ số lượng bán hiển thị phía dưới. | CONFIRMED |
| RGOODS-D041 | Biểu đồ doanh thu xếp hạng theo doanh thu thuần. | CONFIRMED |
| RGOODS-D042 | Biểu đồ số lượng xếp hạng theo số lượng bán ròng. | CONFIRMED |
| RGOODS-D043 | Mỗi biểu đồ hiển thị tối đa 10 mặt hàng. | CONFIRMED |
| RGOODS-D044 | Nếu ít hơn 10 mặt hàng thì chỉ hiển thị số lượng thực tế. | CONFIRMED |
| RGOODS-D045 | Sắp xếp giảm dần theo chỉ số tương ứng. | CONFIRMED |
| RGOODS-D046 | Khi bằng nhau, sử dụng mã hàng hoặc khóa định danh ổn định để phân thứ tự. | CONFIRMED |
| RGOODS-D047 | Hover hiển thị tên hàng và giá trị chính xác, bổ sung mã và đơn vị khi cần. | CONFIRMED |
| RGOODS-D048 | Không ép kết quả doanh thu hoặc số lượng âm về 0; biểu đồ hỗ trợ giá trị âm. | CONFIRMED |
| RGOODS-D049 | Hai biểu đồ cập nhật khi thay đổi bộ lọc hoặc bật gộp hàng hóa. | CONFIRMED |
| RGOODS-D050 | Không có nút xuất file riêng ở chế độ Biểu đồ; đồng bộ công thức tương ứng với Dashboard. | CONFIRMED |

## E. Báo cáo bán hàng theo hàng hóa

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D051 | Sử dụng tiêu đề Báo cáo bán hàng theo hàng hóa. | CONFIRMED |
| RGOODS-D052 | Hiển thị ngày lập và khoảng thời gian báo cáo. | CONFIRMED |
| RGOODS-D053 | Hiển thị ghi chú về phân bổ giảm giá. | CONFIRMED |
| RGOODS-D054 | Giữ 7 cột dữ liệu quan sát được trong ảnh. | CONFIRMED |
| RGOODS-D055 | Bổ sung đơn vị tính khi cần phân biệt số lượng. | CONFIRMED |
| RGOODS-D056 | Hiển thị tổng số mặt hàng phân biệt theo chế độ gộp hiện tại. | CONFIRMED |
| RGOODS-D057 | Hiển thị tổng số lượng bán và số lượng trả. | CONFIRMED |
| RGOODS-D058 | Hiển thị tổng doanh thu, giá trị trả và doanh thu thuần. | CONFIRMED |
| RGOODS-D059 | Dòng tổng hợp tính trên toàn bộ dữ liệu phù hợp, không chỉ trang hiện tại. | CONFIRMED |
| RGOODS-D060 | Giá trị trả trong bảng hiển thị dưới dạng số âm. | CONFIRMED |
| RGOODS-D061 | Không giới hạn báo cáo dạng bảng ở 10 mặt hàng. | CONFIRMED |
| RGOODS-D062 | Mặc định sắp xếp theo doanh thu thuần giảm dần. | CONFIRMED |
| RGOODS-D063 | Mã hàng được liên kết đến chi tiết hàng hóa theo quyền; hành vi thực tế khi nhấn giữ Pending. | CONFIRMED — giữ Pending |
| RGOODS-D064 | Hỗ trợ hiển thị dọc, ngang, phân trang và phóng to báo cáo. | CONFIRMED |

## F. Công thức và nghiệp vụ bán/trả hàng

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D065 | Mặc định sử dụng ngày giao dịch bán/trả hợp lệ làm cơ sở báo cáo hàng hóa. | CONFIRMED |
| RGOODS-D066 | Phân biệt doanh thu theo ngày bán và doanh thu theo thực thu. | CONFIRMED |
| RGOODS-D067 | Không ghi nhận phiếu đặt hàng như giao dịch bán hàng. | CONFIRMED |
| RGOODS-D068 | Không tính phiếu bán chưa đủ điều kiện ghi nhận hoặc đã bị vô hiệu. | CONFIRMED |
| RGOODS-D069 | Doanh thu bán sử dụng giá và giảm giá lịch sử trên hóa đơn. | CONFIRMED |
| RGOODS-D070 | Phân bổ giảm giá toàn hóa đơn theo giá trị từng dòng sau giảm giá dòng. | CONFIRMED |
| RGOODS-D071 | Tổng giảm giá đã phân bổ phải khớp với tổng giảm giá toàn hóa đơn. | CONFIRMED |
| RGOODS-D072 | Không trừ giảm giá hai lần; dùng quy tắc làm tròn chung đã chốt hoặc giữ Pending nếu chưa có. | CONFIRMED — giữ Pending |
| RGOODS-D073 | SL bán ròng = SL bán − SL trả. | CONFIRMED |
| RGOODS-D074 | Doanh thu thuần = Doanh thu bán − giá trị hàng trả (độ lớn dương). | CONFIRMED |
| RGOODS-D075 | Giá trị hàng trả sử dụng snapshot nghiệp vụ trả hàng và giảm giá được phân bổ. | CONFIRMED |
| RGOODS-D076 | Phân biệt giá trị hàng trả với tiền thực hoàn cho khách. | CONFIRMED |
| RGOODS-D077 | Không tính phí vận chuyển thu hộ như doanh thu hàng hóa. | CONFIRMED |
| RGOODS-D078 | Đổi hàng phải tách giao dịch trả và bán hàng thay thế, không ghi nhận trùng. | CONFIRMED |

## G. Lợi nhuận

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D079 | Hỗ trợ thống kê lợi nhuận gộp theo hàng hóa. | CONFIRMED |
| RGOODS-D080 | Sử dụng giá vốn lịch sử tại thời điểm xuất bán. | CONFIRMED |
| RGOODS-D081 | Không dùng giá vốn hiện tại để tính lại lợi nhuận hóa đơn cũ. | CONFIRMED |
| RGOODS-D082 | Giá vốn ròng = Giá vốn bán − Giá vốn hoàn nhập hợp lệ. | CONFIRMED |
| RGOODS-D083 | Lợi nhuận gộp = Doanh thu thuần − Giá vốn ròng. | CONFIRMED |
| RGOODS-D084 | Tỷ suất lợi nhuận chỉ tính khi doanh thu thuần dương và đủ dữ liệu. | CONFIRMED |
| RGOODS-D085 | Thiếu giá vốn hiển thị N/A hoặc cảnh báo, không mặc định bằng 0. | CONFIRMED |
| RGOODS-D086 | Không tính lương, thuế, chi phí vận hành hoặc lợi nhuận ròng doanh nghiệp trong mục này. | CONFIRMED |

## H. Giá trị kho

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D087 | Giá trị kho được thống kê tại một thời điểm xác định. | CONFIRMED |
| RGOODS-D088 | Có thể xem giá trị tồn kho tại một ngày trong quá khứ khi đủ dữ liệu. | CONFIRMED |
| RGOODS-D089 | Sử dụng tồn kho thực tế từ module Inventory. | CONFIRMED |
| RGOODS-D090 | Giá trị tồn kho = Số lượng tồn × Giá vốn hợp lệ tại thời điểm báo cáo. | CONFIRMED |
| RGOODS-D091 | Sử dụng phương pháp tính giá vốn đã thống nhất ở module Kho. | CONFIRMED |
| RGOODS-D092 | Đơn vị quy đổi sử dụng chung tồn của SKU vật lý, không tính trùng. | CONFIRMED |
| RGOODS-D093 | Hàng ngừng kinh doanh còn tồn vẫn được tính vào giá trị kho. | CONFIRMED |
| RGOODS-D094 | Hàng tồn âm không tự ý xử lý giá trị bằng 0; giữ hợp đồng Pending hiện có. | CONFIRMED — giữ Pending |
| RGOODS-D095 | Không sử dụng giá bán để thay thế giá vốn còn thiếu. | CONFIRMED |

## I. Xuất nhập tồn và Xuất nhập tồn chi tiết

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D096 | Xuất nhập tồn sử dụng Inventory Ledger làm nguồn dữ liệu chính thức. | CONFIRMED |
| RGOODS-D097 | Tồn đầu kỳ là tồn ngay trước thời điểm bắt đầu kỳ báo cáo. | CONFIRMED |
| RGOODS-D098 | Tổng nhập là tổng biến động tăng tồn hợp lệ trong kỳ. | CONFIRMED |
| RGOODS-D099 | Tổng xuất là tổng biến động giảm tồn hợp lệ trong kỳ. | CONFIRMED |
| RGOODS-D100 | Tồn cuối kỳ = Tồn đầu kỳ + Tổng nhập − Tổng xuất. | CONFIRMED |
| RGOODS-D101 | Chỉ lấy biến động tồn kho đã được ghi nhận thành công. | CONFIRMED |
| RGOODS-D102 | Phiếu đặt hàng không làm phát sinh xuất nhập tồn. | CONFIRMED |
| RGOODS-D103 | Phiếu tạm và giao dịch tài chính không làm phát sinh biến động kho. | CONFIRMED |
| RGOODS-D104 | Kiểm kho hoàn thành ghi nhận đúng phần chênh lệch. | CONFIRMED |
| RGOODS-D105 | Chứng từ bị hủy hoặc đảo giao dịch phải tuân thủ lịch sử biến động kho. | CONFIRMED |
| RGOODS-D106 | Xuất nhập tồn chi tiết hiển thị từng giao dịch theo trình tự thời gian ổn định. | CONFIRMED |
| RGOODS-D107 | Mỗi dòng chi tiết thể hiện số lượng nhập, xuất và tồn sau giao dịch. | CONFIRMED |
| RGOODS-D108 | Cho phép liên kết đến chứng từ nguồn theo quyền. | CONFIRMED |
| RGOODS-D109 | Báo cáo tổng hợp, chi tiết và Thẻ kho phải đối soát được tại cùng thời điểm. | CONFIRMED |

## J. Xuất file, bảo mật và tích hợp

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-D110 | Nút Xuất tất cả chỉ xuất hiện ở chế độ Báo cáo. | CONFIRMED |
| RGOODS-D111 | Xuất toàn bộ dữ liệu phù hợp bộ lọc. | CONFIRMED |
| RGOODS-D112 | Hỗ trợ PDF, Excel và In thông qua component chung. | CONFIRMED |
| RGOODS-D113 | Giá trị tiền và số lượng trong Excel lưu dưới dạng số. | CONFIRMED |
| RGOODS-D114 | Báo cáo, bản in và file xuất của cùng một lần tạo sử dụng cùng snapshot dữ liệu. | CONFIRMED |
| RGOODS-D115 | Tách quyền xem, xuất file và in. | CONFIRMED |
| RGOODS-D116 | Tách quyền xem doanh thu, giá vốn, lợi nhuận và giá trị kho. | CONFIRMED |
| RGOODS-D117 | Kiểm tra quyền truy cập tại Backend. | CONFIRMED |
| RGOODS-D118 | Không gửi dữ liệu giá vốn hoặc lợi nhuận xuống Frontend nếu người dùng không có quyền. | CONFIRMED |
| RGOODS-D119 | Ghi Audit Log cho hành vi xuất dữ liệu nhạy cảm. | CONFIRMED |
| RGOODS-D120 | Có Loading, Empty, Error và Forbidden State. | CONFIRMED |
| RGOODS-D121 | Phân biệt dữ liệu bằng 0 với dữ liệu chưa xác định. | CONFIRMED |
| RGOODS-D122 | Chống yêu cầu xuất báo cáo trùng lặp. | CONFIRMED |
| RGOODS-D123 | Không tạo dữ liệu tồn kho, công nợ, Sổ quỹ hoặc chứng từ mới từ báo cáo. | CONFIRMED |
| RGOODS-D124 | Tái sử dụng công thức và nguồn dữ liệu từ các module đã chốt. | CONFIRMED |
| RGOODS-D125 | Các hợp đồng tích hợp chưa hoàn thiện tiếp tục để Pending, không tự ý mở chức năng. | CONFIRMED — giữ Pending |

## Phương án

| ID | Quyết định | Trạng thái |
|---|---|---|
| RGOODS-PA-01 | Giữ cả 5 mối quan tâm, chỉ chốt chi tiết giao diện Bán hàng. | CONFIRMED |
| RGOODS-PA-02 | Bốn mối quan tâm còn lại chốt quy tắc cơ bản, giao diện Pending. | CONFIRMED |
| RGOODS-PA-03 | Dùng chung cơ chế tổng hợp Dashboard/Báo cáo bán hàng, phân biệt ngày bán và thực thu. | CONFIRMED |
| RGOODS-PA-04 | Không xây dựng hệ thống tính giá vốn riêng trong Báo cáo. | CONFIRMED |
| RGOODS-PA-05 | Dùng chung Inventory Ledger cho Thẻ kho, Giá trị kho, Xuất nhập tồn tổng hợp và chi tiết. | CONFIRMED |
| RGOODS-PA-06 | Chỉ đọc, không thay đổi tồn kho hoặc sửa chứng từ trực tiếp. | CONFIRMED |
