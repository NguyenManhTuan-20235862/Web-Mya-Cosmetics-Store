# Quyết định — Báo cáo khách hàng v1.0
05/12/2026: người dùng đồng ý cả 115 đề xuất và 6 phương án; ảnh thiếu để Pending. CONFIRMED là phê duyệt nguyên tắc/phạm vi, không phải xác minh UI hay nghiệm thu.

## A. Phạm vi và giao diện

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D001 | Sử dụng mã màn hình `SCR-REPORT-005`. | CONFIRMED |
| RCUST-D002 | Thuộc module `MOD-REPORT`. | CONFIRMED |
| RCUST-D003 | Hỗ trợ hai chế độ Biểu đồ và Báo cáo. | CONFIRMED |
| RCUST-D004 | Mặc định mở chế độ Biểu đồ. | CONFIRMED |
| RCUST-D005 | Mặc định Mối quan tâm là Bán hàng. | CONFIRMED |
| RCUST-D006 | Giữ đủ 4 lựa chọn trong Mối quan tâm. | CONFIRMED |
| RCUST-D007 | Chốt chi tiết giao diện Bán hàng dựa trên ảnh hiện có. | CONFIRMED |
| RCUST-D008 | Giao diện Lợi nhuận để Pending. | CONFIRMED — giữ Pending |
| RCUST-D009 | Giao diện Công nợ để Pending. | CONFIRMED — giữ Pending |
| RCUST-D010 | Giao diện Hàng bán theo khách để Pending. | CONFIRMED — giữ Pending |
| RCUST-D011 | Tái sử dụng các component báo cáo đã thiết kế. | CONFIRMED |
| RCUST-D012 | Không làm Nhóm khách hàng, Kênh bán, Đối tác giao hàng, bộ lọc Chi nhánh và quảng cáo KiotViet. | CONFIRMED |

## B. Bộ lọc

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D013 | Thời gian mặc định của mục Bán hàng là Tuần này. | CONFIRMED |
| RCUST-D014 | Tuần tính từ thứ Hai đến Chủ nhật. | CONFIRMED |
| RCUST-D015 | Sử dụng múi giờ Việt Nam. | CONFIRMED |
| RCUST-D016 | Tái sử dụng Date Filter chung. | CONFIRMED |
| RCUST-D017 | Hỗ trợ khoảng thời gian tùy chỉnh. | CONFIRMED |
| RCUST-D018 | Kiểm tra ngày bắt đầu không lớn hơn ngày kết thúc. | CONFIRMED |
| RCUST-D019 | Tìm khách hàng theo mã, tên hoặc số điện thoại. | CONFIRMED |
| RCUST-D020 | Tìm kiếm không phân biệt hoa thường và dấu tiếng Việt. | CONFIRMED |
| RCUST-D021 | Để trống khách hàng nghĩa là lấy toàn bộ khách hàng phù hợp. | CONFIRMED |
| RCUST-D022 | Hỗ trợ tìm kiếm và thống kê riêng Khách lẻ. | CONFIRMED |
| RCUST-D023 | Giữ bộ lọc tương thích khi chuyển giữa Biểu đồ và Báo cáo. | CONFIRMED |
| RCUST-D024 | Sidebar có thể thu gọn và mở rộng. | CONFIRMED |

## C. Định danh khách hàng

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D025 | Tổng hợp khách hàng theo Customer ID. | CONFIRMED |
| RCUST-D026 | Không tổng hợp dựa trên tên giống nhau. | CONFIRMED |
| RCUST-D027 | Hai khách hàng trùng tên nhưng khác ID vẫn được thống kê riêng. | CONFIRMED |
| RCUST-D028 | Đổi tên khách hàng không làm tách dữ liệu lịch sử. | CONFIRMED |
| RCUST-D029 | Khách hàng ngừng hoạt động vẫn được thống kê giao dịch cũ. | CONFIRMED |
| RCUST-D030 | Khách lẻ được tổng hợp thành một đối tượng riêng. | CONFIRMED |
| RCUST-D031 | Khách lẻ được tính là một dòng trong tổng số đối tượng thống kê bán hàng. | CONFIRMED |
| RCUST-D032 | Không tạo Customer ID thông thường cho từng hóa đơn Khách lẻ. | CONFIRMED |
| RCUST-D033 | Khách chỉ phát sinh trả hàng trong kỳ vẫn xuất hiện trong báo cáo. | CONFIRMED |
| RCUST-D034 | Khách không phát sinh giao dịch bán/trả hợp lệ trong kỳ không xuất hiện ở mục Bán hàng. | CONFIRMED |

## D. Biểu đồ Top 10

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D035 | Sử dụng biểu đồ thanh ngang. | CONFIRMED |
| RCUST-D036 | Giữ tiêu đề Top 10 khách hàng mua nhiều nhất (đã trừ trả hàng). | CONFIRMED |
| RCUST-D037 | Xếp hạng theo doanh thu thuần. | CONFIRMED |
| RCUST-D038 | Hiển thị tối đa 10 đối tượng thống kê. | CONFIRMED |
| RCUST-D039 | Có ít hơn 10 đối tượng thì hiển thị số lượng thực tế. | CONFIRMED |
| RCUST-D040 | Sắp xếp doanh thu thuần giảm dần. | CONFIRMED |
| RCUST-D041 | Nếu bằng nhau, sử dụng mã hoặc khóa định danh ổn định để phân thứ tự. | CONFIRMED |
| RCUST-D042 | Hover hiển thị tên, mã khách hàng và giá trị chính xác. | CONFIRMED |
| RCUST-D043 | Hỗ trợ giá trị bằng 0 và giá trị âm đối với khách có giao dịch phù hợp. | CONFIRMED |
| RCUST-D044 | Biểu đồ cập nhật theo bộ lọc; không có nút xuất file riêng trong chế độ này. | CONFIRMED |

## E. Báo cáo bán hàng theo khách hàng

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D045 | Giữ đúng 5 cột đã quan sát trong ảnh. | CONFIRMED |
| RCUST-D046 | Hiển thị ngày lập báo cáo và khoảng thời gian thống kê. | CONFIRMED |
| RCUST-D047 | Hiển thị thông tin cửa hàng từ cấu hình hệ thống. | CONFIRMED |
| RCUST-D048 | Có dòng tổng số khách hàng theo quy tắc thống kê đã chốt. | CONFIRMED |
| RCUST-D049 | Có tổng doanh thu, giá trị trả và doanh thu thuần. | CONFIRMED |
| RCUST-D050 | Dòng tổng hợp tính trên toàn bộ kết quả, không chỉ trang hiện tại. | CONFIRMED |
| RCUST-D051 | Báo cáo dạng bảng không giới hạn ở Top 10. | CONFIRMED |
| RCUST-D052 | Mặc định sắp xếp theo doanh thu thuần giảm dần. | CONFIRMED |
| RCUST-D053 | Giá trị trả hiển thị dưới dạng số dương giống ảnh tham chiếu. | CONFIRMED |
| RCUST-D054 | Mã KH liên kết đến hồ sơ khách hàng theo quyền; hành vi chính xác khi nhấn để Pending. | CONFIRMED — giữ Pending |
| RCUST-D055 | Không điều hướng Khách lẻ đến một hồ sơ khách hàng không tồn tại. | CONFIRMED |

## F. Công thức doanh thu

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D056 | Báo cáo bán hàng theo khách hàng mặc định sử dụng ngày giao dịch bán/trả hợp lệ. | CONFIRMED |
| RCUST-D057 | Phân biệt doanh thu giao dịch với doanh thu thực thu của Dashboard. | CONFIRMED |
| RCUST-D058 | Không ghi nhận phiếu đặt hàng là doanh thu bán hàng. | CONFIRMED |
| RCUST-D059 | Không tính hóa đơn bị hủy hoặc chưa đủ điều kiện ghi nhận doanh thu. | CONFIRMED |
| RCUST-D060 | Sử dụng giá và giảm giá lịch sử trên hóa đơn. | CONFIRMED |
| RCUST-D061 | Doanh thu thuần = Doanh thu bán − Giá trị trả không âm. | CONFIRMED |
| RCUST-D062 | Giá trị trả và số tiền thực tế hoàn khách là hai chỉ số khác nhau. | CONFIRMED |
| RCUST-D063 | Phí vận chuyển thu hộ không được tính vào doanh thu hàng hóa. | CONFIRMED |
| RCUST-D064 | Đổi hàng phải tách giao dịch trả và bán hàng thay thế; không tính trùng. | CONFIRMED |
| RCUST-D065 | Tổng doanh thu phải đối soát được với Báo cáo bán hàng và Báo cáo hàng hóa khi cùng cơ sở ghi nhận, phạm vi và bộ lọc. | CONFIRMED |

## G. Lợi nhuận

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D066 | Hỗ trợ thống kê lợi nhuận gộp theo khách hàng. | CONFIRMED |
| RCUST-D067 | Sử dụng giá vốn lịch sử của giao dịch bán. | CONFIRMED |
| RCUST-D068 | Không lấy giá vốn hiện tại để tính lại giao dịch cũ. | CONFIRMED |
| RCUST-D069 | Giá vốn hoàn nhập lấy từ nghiệp vụ trả hàng hợp lệ. | CONFIRMED |
| RCUST-D070 | Giá vốn ròng = Giá vốn bán − Giá vốn hoàn nhập. | CONFIRMED |
| RCUST-D071 | Lợi nhuận gộp = Doanh thu thuần − Giá vốn ròng. | CONFIRMED |
| RCUST-D072 | Tỷ suất lợi nhuận chỉ tính khi doanh thu thuần dương và đủ dữ liệu. | CONFIRMED |
| RCUST-D073 | Chấp nhận lợi nhuận âm nếu phát sinh thực tế. | CONFIRMED |
| RCUST-D074 | Thiếu giá vốn hiển thị N/A hoặc cảnh báo, không thay thế bằng 0. | CONFIRMED |
| RCUST-D075 | Không tính lương, chi phí vận hành hoặc lợi nhuận ròng toàn doanh nghiệp. | CONFIRMED |

## H. Công nợ

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D076 | Sử dụng Customer Debt Ledger làm nguồn dữ liệu chính thức. | CONFIRMED |
| RCUST-D077 | Không xây dựng sổ công nợ riêng trong module Báo cáo. | CONFIRMED |
| RCUST-D078 | Hiển thị nợ đầu kỳ, phát sinh tăng, phát sinh giảm và nợ cuối kỳ. | CONFIRMED |
| RCUST-D079 | Nợ đầu kỳ là dư nợ ngay trước thời điểm bắt đầu kỳ. | CONFIRMED |
| RCUST-D080 | Nợ cuối kỳ = Nợ đầu kỳ + Phát sinh tăng − Phát sinh giảm. | CONFIRMED |
| RCUST-D081 | Lấy công nợ từ hóa đơn, trả hàng, thanh toán và điều chỉnh hợp lệ. | CONFIRMED |
| RCUST-D082 | Thanh toán liên kết với hóa đơn và Sổ quỹ chỉ làm biến động công nợ một lần. | CONFIRMED |
| RCUST-D083 | Phân bổ khoản thanh toán không tạo thêm một lần thu tiền mới. | CONFIRMED |
| RCUST-D084 | Khoản chưa phân bổ, tiền đặt cọc sử dụng quy tắc công nợ đã chốt; không tự động coi là doanh thu. | CONFIRMED |
| RCUST-D085 | Điều chỉnh công nợ phải có chứng từ và lịch sử, không ghi đè dữ liệu cũ. | CONFIRMED |
| RCUST-D086 | Giao dịch hủy hoặc đảo công nợ tuân thủ quy tắc ledger. | CONFIRMED |
| RCUST-D087 | Giữ đúng dư nợ dương, âm và bằng 0. | CONFIRMED |
| RCUST-D088 | Khách không giao dịch trong kỳ nhưng còn nợ đầu kỳ vẫn xuất hiện. | CONFIRMED |
| RCUST-D089 | Báo cáo công nợ không cho phép thanh toán hoặc điều chỉnh trực tiếp. | CONFIRMED |
| RCUST-D090 | Không bổ sung chiết khấu thanh toán và Tạo QR đã bị loại khỏi module Khách hàng. | CONFIRMED |

## I. Hàng bán theo khách

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D091 | Thống kê hàng bán theo từng Customer ID và SKU. | CONFIRMED |
| RCUST-D092 | Hiển thị mã hàng, tên hàng và đơn vị tính. | CONFIRMED |
| RCUST-D093 | Thống kê số lượng bán. | CONFIRMED |
| RCUST-D094 | Thống kê số lượng trả. | CONFIRMED |
| RCUST-D095 | Số lượng bán ròng = Số lượng bán − Số lượng trả. | CONFIRMED |
| RCUST-D096 | Thống kê doanh thu, giá trị trả và doanh thu thuần. | CONFIRMED |
| RCUST-D097 | Sử dụng hệ số quy đổi lịch sử khi cần tổng hợp đơn vị. | CONFIRMED |
| RCUST-D098 | Không cộng số lượng giữa các đơn vị không tương thích. | CONFIRMED |
| RCUST-D099 | Hàng hóa ngừng kinh doanh vẫn được thống kê giao dịch lịch sử. | CONFIRMED |
| RCUST-D100 | Tổng hợp theo hàng hóa phải đối soát được với tổng doanh thu của khách tương ứng. | CONFIRMED |

## J. Xuất file, bảo mật và tích hợp

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-D101 | Xuất tất cả chỉ xuất hiện trong chế độ Báo cáo. | CONFIRMED |
| RCUST-D102 | Xuất toàn bộ dữ liệu phù hợp với bộ lọc. | CONFIRMED |
| RCUST-D103 | Hỗ trợ Excel, PDF và In bằng component chung. | CONFIRMED |
| RCUST-D104 | Hỗ trợ hướng hiển thị dọc/ngang. | CONFIRMED |
| RCUST-D105 | Hỗ trợ phân trang, zoom và toàn màn hình trong Report Viewer. | CONFIRMED |
| RCUST-D106 | Tiền và số lượng trong Excel sử dụng kiểu dữ liệu số. | CONFIRMED |
| RCUST-D107 | Bản xem, bản in và bản xuất của cùng lần tạo sử dụng chung snapshot. | CONFIRMED |
| RCUST-D108 | Tách quyền xem, xuất file và in báo cáo. | CONFIRMED |
| RCUST-D109 | Tách quyền xem doanh thu, lợi nhuận và công nợ. | CONFIRMED |
| RCUST-D110 | Kiểm tra quyền tại Backend. | CONFIRMED |
| RCUST-D111 | Không gửi dữ liệu nhạy cảm xuống Frontend nếu thiếu quyền. | CONFIRMED |
| RCUST-D112 | Ghi Audit Log đối với hành vi xuất dữ liệu nhạy cảm. | CONFIRMED |
| RCUST-D113 | Hỗ trợ Loading, Empty, Error và Forbidden State. | CONFIRMED |
| RCUST-D114 | Phân biệt dữ liệu bằng 0 với dữ liệu chưa xác định. | CONFIRMED |
| RCUST-D115 | Báo cáo chỉ đọc, không tạo hoặc thay đổi tồn kho, hóa đơn, phiếu thu/chi và công nợ. | CONFIRMED |

## Phương án

| ID | Quyết định | Trạng thái |
|---|---|---|
| RCUST-PA01 | Giữ cả 4 mối quan tâm, nhưng chỉ chốt giao diện Bán hàng ở giai đoạn hiện tại. | CONFIRMED |
| RCUST-PA02 | Ba mối quan tâm Lợi nhuận, Công nợ và Hàng bán theo khách chốt nguyên tắc nghiệp vụ, giao diện chi tiết để Pending. | CONFIRMED |
| RCUST-PA03 | Khách lẻ được tổng hợp thành một đối tượng thống kê riêng, không tạo hồ sơ khách hàng giả. | CONFIRMED |
| RCUST-PA04 | Dùng chung cơ chế tổng hợp doanh thu với Báo cáo bán hàng và Báo cáo hàng hóa, xử lý dấu giá trị trả ở lớp hiển thị. | CONFIRMED |
| RCUST-PA05 | Dùng chung Customer Debt Ledger với module Khách hàng và Sổ quỹ. | CONFIRMED |
| RCUST-PA06 | Không phát triển thêm CRM, phân hạng khách hàng, tích điểm, RFM hoặc nhóm khách hàng. | CONFIRMED |
