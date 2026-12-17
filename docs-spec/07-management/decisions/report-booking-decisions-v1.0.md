# Quyết định — Báo cáo đặt hàng v1.0

Ngày 05/12/2026 — chủ dự án đồng ý cả 100 đề xuất; ảnh thiếu Pending. CONFIRMED chỉ là nghiệp vụ, không phải đã triển khai.

## A. Phạm vi và giao diện

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D001 | Sử dụng mã màn hình SCR-REPORT-003. | CONFIRMED |
| RBOOK-D002 | Thuộc module MOD-REPORT. | CONFIRMED |
| RBOOK-D003 | Hỗ trợ hai chế độ Biểu đồ và Báo cáo. | CONFIRMED |
| RBOOK-D004 | Mặc định mở chế độ Biểu đồ. | CONFIRMED |
| RBOOK-D005 | Mặc định Mối quan tâm là Hàng hóa. | CONFIRMED |
| RBOOK-D006 | Các lựa chọn Mối quan tâm khác chưa quan sát được để Pending. | CONFIRMED — dependency Pending |
| RBOOK-D007 | Giữ nguyên bộ lọc chung khi chuyển kiểu hiển thị. | CONFIRMED |
| RBOOK-D008 | Tái sử dụng Report Viewer và Report Chart. | CONFIRMED |
| RBOOK-D009 | Cho phép thu gọn và mở lại sidebar bộ lọc. | CONFIRMED |
| RBOOK-D010 | Không bổ sung Kênh bán, Đối tác giao hàng, Chi nhánh, Nhóm khách hàng. | CONFIRMED |

## B. Bộ lọc

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D011 | Thời gian đặt hàng mặc định là Tuần này. | CONFIRMED |
| RBOOK-D012 | Tuần được tính từ thứ Hai đến Chủ nhật. | CONFIRMED |
| RBOOK-D013 | Tái sử dụng các khoảng thời gian của Báo cáo bán hàng. | CONFIRMED |
| RBOOK-D014 | Hỗ trợ khoảng thời gian tùy chỉnh. | CONFIRMED |
| RBOOK-D015 | Thời gian giao hàng mặc định là Toàn thời gian. | CONFIRMED |
| RBOOK-D016 | Thời gian giao hàng lọc theo ngày dự kiến giao trên phiếu đặt. | CONFIRMED |
| RBOOK-D017 | Cho phép lọc thời gian dự kiến giao trong tương lai. | CONFIRMED |
| RBOOK-D018 | Phiếu chưa có ngày dự kiến giao vẫn xuất hiện khi chọn Toàn thời gian. | CONFIRMED |
| RBOOK-D019 | Phiếu chưa có ngày dự kiến giao không xuất hiện khi lọc theo một khoảng ngày giao cụ thể. | CONFIRMED |
| RBOOK-D020 | Hai bộ lọc thời gian đặt và giao kết hợp theo AND. | CONFIRMED |
| RBOOK-D021 | Sử dụng múi giờ Việt Nam. | CONFIRMED |
| RBOOK-D022 | Danh sách trạng thái lấy từ module Đặt hàng, không định nghĩa lại. | CONFIRMED — dependency Pending |
| RBOOK-D023 | Cho phép chọn nhiều trạng thái. | CONFIRMED |
| RBOOK-D024 | Mặc định thống kê tất cả phiếu đã lưu hợp lệ, ngoại trừ phiếu đã hủy. | CONFIRMED |
| RBOOK-D025 | Cho phép chọn riêng phiếu đã hủy để kiểm tra lịch sử, nhưng không cộng vào nhu cầu đặt hợp lệ. | CONFIRMED — dependency Pending |
| RBOOK-D026 | Tìm khách hàng theo mã, tên hoặc số điện thoại. | CONFIRMED |
| RBOOK-D027 | Hỗ trợ thống kê Khách lẻ. | CONFIRMED |
| RBOOK-D028 | Tìm hàng hóa theo mã SKU hoặc tên hàng. | CONFIRMED |
| RBOOK-D029 | Bộ lọc hàng hóa chỉ tổng hợp các dòng hàng phù hợp, không lấy toàn bộ hàng khác trong cùng phiếu. | CONFIRMED |
| RBOOK-D030 | Bộ lọc Loại hàng để Pending cho đến khi xác minh danh sách loại hàng. | CONFIRMED — dependency Pending |
| RBOOK-D031 | Bộ lọc Nhóm hàng hỗ trợ nhóm cha và nhóm con. | CONFIRMED |
| RBOOK-D032 | Bộ lọc Nhân viên dựa trên người nhận đặt, bao gồm nhân viên đã ngừng hoạt động trong dữ liệu lịch sử. | CONFIRMED |

## C. Gộp hàng hóa

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D033 | Checkbox Gộp hàng hóa cùng loại mặc định không chọn. | CONFIRMED |
| RBOOK-D034 | Không gộp thì thống kê riêng theo SKU và đơn vị bán. | CONFIRMED |
| RBOOK-D035 | Gộp hàng hóa theo Product ID, không dựa trên tên. | CONFIRMED |
| RBOOK-D036 | Các biến thể cùng Product có thể được gộp thành một dòng tổng hợp. | CONFIRMED |
| RBOOK-D037 | Chỉ cộng số lượng của các đơn vị tương thích hoặc có quy đổi hợp lệ. | CONFIRMED — dependency Pending |
| RBOOK-D038 | Nếu không thể quy đổi thì hiển thị số lượng theo từng đơn vị riêng. | CONFIRMED — dependency Pending |
| RBOOK-D039 | Khi gộp, tổng giá trị hàng đặt không thay đổi. | CONFIRMED |
| RBOOK-D040 | Checkbox Gộp theo nhóm hàng chỉ xuất hiện ở chế độ Báo cáo. | CONFIRMED |
| RBOOK-D041 | Gộp theo nhóm hàng mặc định không chọn. | CONFIRMED |
| RBOOK-D042 | Cho phép bật đồng thời hai checkbox. | CONFIRMED |
| RBOOK-D043 | Khi bật cả hai, sử dụng cấu trúc Nhóm hàng → Product → SKU → Chi tiết phiếu đặt. | CONFIRMED |
| RBOOK-D044 | Hàng hóa không thuộc nhóm được đưa vào nhóm Chưa phân nhóm. | CONFIRMED |
| RBOOK-D045 | Hàng thuộc nhiều nhóm không được tính trùng; quy tắc chọn nhóm đại diện cần đồng bộ với module Hàng hóa. | CONFIRMED — dependency Pending |

## D. Chế độ Biểu đồ

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D046 | Sử dụng biểu đồ thanh ngang. | CONFIRMED |
| RBOOK-D047 | Tiêu đề Top 10 hàng hóa được đặt nhiều nhất. | CONFIRMED |
| RBOOK-D048 | Xếp hạng theo số lượng đặt, không theo giá trị tiền. | CONFIRMED — dependency Pending |
| RBOOK-D049 | Hiển thị tối đa 10 mặt hàng. | CONFIRMED |
| RBOOK-D050 | Không thêm dữ liệu giả nếu có ít hơn 10 mặt hàng. | CONFIRMED |
| RBOOK-D051 | Sắp xếp số lượng đặt giảm dần, nếu bằng nhau thì sắp xếp theo mã hàng. | CONFIRMED — dependency Pending |
| RBOOK-D052 | Hover hiển thị mã, tên, đơn vị, số lượng và giá trị đặt. | CONFIRMED |
| RBOOK-D053 | Biểu đồ thay đổi khi bật Gộp hàng hóa cùng loại. | CONFIRMED |
| RBOOK-D054 | Không hỗ trợ xuất file biểu đồ riêng. | CONFIRMED |
| RBOOK-D055 | Có trạng thái Loading, Empty, Error và Forbidden. | CONFIRMED |

## E. Chế độ Báo cáo

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D056 | Tái sử dụng FT-COMMON-005 – Report Viewer. | CONFIRMED |
| RBOOK-D057 | Hỗ trợ hiển thị dọc và ngang. | CONFIRMED |
| RBOOK-D058 | Tiêu đề Báo cáo đặt hàng theo hàng hóa. | CONFIRMED |
| RBOOK-D059 | Header hiển thị ngày lập và khoảng thời gian thống kê. | CONFIRMED |
| RBOOK-D060 | Giữ bốn cột Mã hàng, Tên hàng, SL đặt, Giá trị hàng đặt. | CONFIRMED |
| RBOOK-D061 | Bổ sung thông tin đơn vị tính khi cần phân biệt số lượng. | CONFIRMED |
| RBOOK-D062 | Hiển thị tổng số mặt hàng phân biệt theo cách gộp hiện tại. | CONFIRMED |
| RBOOK-D063 | Hiển thị tổng số lượng theo đơn vị tương thích và tổng giá trị hàng đặt. | CONFIRMED |
| RBOOK-D064 | Dòng tổng tính trên toàn bộ kết quả lọc. | CONFIRMED |
| RBOOK-D065 | Báo cáo hiển thị toàn bộ mặt hàng phù hợp, không giới hạn Top 10. | CONFIRMED |
| RBOOK-D066 | Cho phép mở rộng chi tiết bằng dấu +. | CONFIRMED |
| RBOOK-D067 | Chi tiết hiển thị phiếu đặt, khách hàng, ngày đặt, số lượng, giá và trạng thái. | CONFIRMED — dependency Pending |
| RBOOK-D068 | Cho phép mở rộng nhiều dòng cùng lúc. | CONFIRMED |
| RBOOK-D069 | Mã hàng và mã phiếu đặt trong báo cáo liên kết đến chứng từ gốc theo quyền. | CONFIRMED |

## F. Công thức và nguồn dữ liệu

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D070 | Chỉ lấy dữ liệu từ phiếu đặt hàng đã lưu. | CONFIRMED |
| RBOOK-D071 | Tab đặt hàng chưa lưu không được tính vào báo cáo. | CONFIRMED |
| RBOOK-D072 | Phiếu tạm đã lưu được đưa vào báo cáo nhu cầu đặt hàng. | CONFIRMED |
| RBOOK-D073 | SL đặt là số lượng trên phiếu đặt, không phải số lượng tồn kho. | CONFIRMED |
| RBOOK-D074 | SL đặt không phải số lượng đã bán hoặc số lượng còn phải xử lý. | CONFIRMED |
| RBOOK-D075 | Phiếu đã hoàn thành vẫn được thống kê theo số lượng đã đặt. | CONFIRMED |
| RBOOK-D076 | Không cộng trùng hàng hóa từ hóa đơn được tạo ra từ phiếu đặt. | CONFIRMED |
| RBOOK-D077 | Nếu phát sinh xử lý từng phần, vẫn phân biệt SL đặt và SL đã chuyển hóa đơn; không tự mở chức năng xử lý từng phần còn Pending. | CONFIRMED — dependency Pending |
| RBOOK-D078 | Giá trị hàng đặt bằng số lượng nhân giá bán sau giảm giá từng dòng. | CONFIRMED |
| RBOOK-D079 | Không trừ giảm giá toàn phiếu vào chỉ số Giá trị hàng đặt. | CONFIRMED |
| RBOOK-D080 | Sử dụng giá lịch sử lưu trên phiếu đặt, không lấy giá bán hiện tại. | CONFIRMED |
| RBOOK-D081 | Thay đổi bảng giá không làm thay đổi báo cáo của phiếu đặt cũ. | CONFIRMED |
| RBOOK-D082 | Tiền đặt cọc, tiền đã trả và tiền còn phải thu không làm thay đổi Giá trị hàng đặt. | CONFIRMED |
| RBOOK-D083 | Không tự ghi nhận doanh thu từ phiếu đặt hàng. | CONFIRMED |
| RBOOK-D084 | Không thay đổi tồn kho, không giữ hàng, không tạo thẻ kho và không thay đổi giá vốn. | CONFIRMED |
| RBOOK-D085 | Không tự tạo giao dịch Sổ quỹ hoặc điều chỉnh công nợ. | CONFIRMED |
| RBOOK-D086 | Những trạng thái và nghiệp vụ nguồn chưa hoàn thiện tiếp tục giữ Pending. | CONFIRMED — dependency Pending |

## G. Xuất file, phân quyền và bảo mật

| ID | Quyết định | Trạng thái |
|---|---|---|
| RBOOK-D087 | Chỉ hiển thị nút Xuất tất cả ở chế độ Báo cáo. | CONFIRMED |
| RBOOK-D088 | Xuất toàn bộ dữ liệu thỏa mãn bộ lọc, bao gồm dữ liệu chi tiết. | CONFIRMED |
| RBOOK-D089 | Hỗ trợ PDF, Excel và In. | CONFIRMED |
| RBOOK-D090 | Excel lưu các giá trị tiền và số lượng dưới dạng số. | CONFIRMED |
| RBOOK-D091 | Biểu đồ và Báo cáo sử dụng chung công thức và tập dữ liệu nguồn. | CONFIRMED |
| RBOOK-D092 | File xuất, bản in và báo cáo sử dụng cùng snapshot dữ liệu được tạo. | CONFIRMED |
| RBOOK-D093 | Không lưu bản báo cáo thành một chứng từ nghiệp vụ riêng. | CONFIRMED |
| RBOOK-D094 | Tách quyền xem, xuất file và in báo cáo. | CONFIRMED |
| RBOOK-D095 | Kiểm tra quyền truy cập dữ liệu phiếu đặt hàng tại Backend. | CONFIRMED — dependency Pending |
| RBOOK-D096 | Nhân viên không mặc định được xem dữ liệu của toàn bộ nhân viên khác. | CONFIRMED — dependency Pending |
| RBOOK-D097 | Ghi Audit Log khi xuất dữ liệu nhạy cảm. | CONFIRMED — dependency Pending |
| RBOOK-D098 | Chống yêu cầu xuất file trùng lặp. | CONFIRMED — dependency Pending |
| RBOOK-D099 | Phân biệt dữ liệu bằng 0 với dữ liệu chưa xác định hoặc chưa đủ điều kiện tính. | CONFIRMED |
| RBOOK-D100 | Báo cáo là chức năng chỉ đọc, không thay đổi bất kỳ chứng từ nguồn nào. | CONFIRMED |
