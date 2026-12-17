# Quyết định Báo cáo bán hàng — v1.0

100/100 CONFIRMED: câu 01–05 được duyệt trước, 06–100 duyệt sau. Việc duyệt scope không đóng các dependency dữ liệu.

| ID | Nội dung | Trạng thái |
|---|---|---|
| RSALES-D001 | Bỏ bộ lọc Kênh bán. | CONFIRMED |
| RSALES-D002 | Bộ lọc Bảng giá Pending. | CONFIRMED |
| RSALES-D003 | Làm đầy đủ cả 5 mối quan tâm theo đề xuất. | CONFIRMED |
| RSALES-D004 | Chỉ xuất file ở chế độ Báo cáo; không xuất biểu đồ riêng. | CONFIRMED |
| RSALES-D005 | Loại bỏ banner quảng cáo. | CONFIRMED |
| RSALES-D006 | Sử dụng mã màn hình `SCR-REPORT-002`. | CONFIRMED |
| RSALES-D007 | Mặc định mở chế độ Biểu đồ. | CONFIRMED |
| RSALES-D008 | Mặc định Mối quan tâm là Thời gian. | CONFIRMED |
| RSALES-D009 | Cả 5 mối quan tâm đều hỗ trợ Biểu đồ và Báo cáo. | CONFIRMED |
| RSALES-D010 | Giữ nguyên bộ lọc khi chuyển kiểu hiển thị. | CONFIRMED |
| RSALES-D011 | Tái sử dụng Report Viewer từ Báo cáo cuối ngày. | CONFIRMED |
| RSALES-D012 | Tạo Report Chart dùng chung cho các module báo cáo tiếp theo. | CONFIRMED |
| RSALES-D013 | Cho phép thu gọn và mở lại sidebar bộ lọc. | CONFIRMED |
| RSALES-D014 | Báo cáo chỉ đọc, không thay đổi dữ liệu nguồn. | CONFIRMED |
| RSALES-D015 | Không hiển thị thông tin chi nhánh do shop chỉ quản lý một cửa hàng. | CONFIRMED |
| RSALES-D016 | Mặc định thời gian là Tuần này. | CONFIRMED |
| RSALES-D017 | Tuần được tính từ thứ Hai đến Chủ nhật. | CONFIRMED |
| RSALES-D018 | Hỗ trợ Hôm nay, Hôm qua, 7 ngày qua, Tuần này, Tuần trước. | CONFIRMED |
| RSALES-D019 | Hỗ trợ Tháng này, Tháng trước, Năm nay, Năm trước. | CONFIRMED |
| RSALES-D020 | Hỗ trợ khoảng thời gian tùy chỉnh. | CONFIRMED |
| RSALES-D021 | Sử dụng múi giờ Việt Nam. | CONFIRMED |
| RSALES-D022 | Không đưa ngày tương lai vào số liệu thực tế. | CONFIRMED |
| RSALES-D023 | Phương thức bán hàng gồm Có giao hàng và Không giao hàng. | CONFIRMED |
| RSALES-D024 | Bán nhanh và Bán thường cùng thuộc Không giao hàng. | CONFIRMED |
| RSALES-D025 | Không chọn phương thức bán hàng được hiểu là tất cả. | CONFIRMED |
| RSALES-D026 | Bộ lọc Bảng giá chưa kích hoạt cho đến khi đóng Pending. | CONFIRMED |
| RSALES-D027 | Các nhóm bộ lọc kết hợp AND, nhiều lựa chọn cùng nhóm kết hợp OR. | CONFIRMED |
| RSALES-D028 | Cho phép chọn cơ sở ngày bán hoặc ngày thanh toán đối với báo cáo doanh thu; mặc định ngày thanh toán. | CONFIRMED |
| RSALES-D029 | Sử dụng biểu đồ cột để thể hiện doanh thu thuần. | CONFIRMED |
| RSALES-D030 | Biểu đồ hỗ trợ giá trị dương, âm và bằng 0. | CONFIRMED |
| RSALES-D031 | Hover vào cột hiển thị thời gian và giá trị chính xác. | CONFIRMED |
| RSALES-D032 | Tự động nhóm theo ngày, tháng hoặc năm tùy khoảng thời gian, hiển thị rõ đơn vị nhóm. | CONFIRMED |
| RSALES-D033 | Báo cáo dạng bảng sắp xếp thời gian mới nhất trước. | CONFIRMED |
| RSALES-D034 | Giữ bốn cột Thời gian, Doanh thu, Giá trị trả, Doanh thu thuần. | CONFIRMED |
| RSALES-D035 | Giá trị trả hiển thị số âm. | CONFIRMED |
| RSALES-D036 | Doanh thu thuần bằng Doanh thu cộng Giá trị trả có dấu, trên cùng cơ sở ghi nhận. | CONFIRMED |
| RSALES-D037 | Hiển thị dòng tổng cộng của toàn bộ kết quả lọc. | CONFIRMED |
| RSALES-D038 | Cho phép mở rộng từng dòng thời gian để xem giao dịch đóng góp. | CONFIRMED |
| RSALES-D039 | Cho phép mở nhiều dòng thời gian cùng lúc. | CONFIRMED |
| RSALES-D040 | Mã giao dịch trong chi tiết liên kết đến chứng từ gốc theo quyền. | CONFIRMED |
| RSALES-D041 | Không nhân đôi doanh thu khi một hóa đơn có nhiều lần thanh toán. | CONFIRMED |
| RSALES-D042 | Khoản thu công nợ cũ được ghi nhận đúng kỳ đủ điều kiện. | CONFIRMED |
| RSALES-D043 | Tiền đặt cọc chưa đủ điều kiện ghi nhận không tính là doanh thu. | CONFIRMED |
| RSALES-D044 | Không ghi nhận COD chưa thực nhận vào doanh thu thực thu. | CONFIRMED |
| RSALES-D045 | Không tính phí ship thu hộ vào doanh thu hàng hóa. | CONFIRMED |
| RSALES-D046 | Chỉ tính lợi nhuận gộp từ bán hàng, không tính lợi nhuận ròng toàn cửa hàng. | CONFIRMED |
| RSALES-D047 | Doanh thu và giá vốn phải sử dụng cùng cơ sở ghi nhận giao dịch. | CONFIRMED |
| RSALES-D048 | Sử dụng giá vốn lịch sử đã ghi nhận khi bán hàng. | CONFIRMED |
| RSALES-D049 | Giá vốn hoàn nhập từ hàng trả lấy theo nghiệp vụ tồn kho hợp lệ. | CONFIRMED |
| RSALES-D050 | Không sử dụng giá vốn hiện tại để tính lại lợi nhuận quá khứ. | CONFIRMED |
| RSALES-D051 | Thiếu giá vốn thì cảnh báo, không mặc định bằng 0. | CONFIRMED |
| RSALES-D052 | Hiển thị doanh thu thuần, giá vốn ròng, lợi nhuận gộp và tỷ suất lợi nhuận. | CONFIRMED |
| RSALES-D053 | Tỷ suất lợi nhuận hiển thị N/A khi doanh thu thuần không dương. | CONFIRMED |
| RSALES-D054 | Hỗ trợ lợi nhuận âm. | CONFIRMED |
| RSALES-D055 | Không trừ toàn bộ phiếu chi Sổ quỹ vào lợi nhuận gộp. | CONFIRMED |
| RSALES-D056 | Biểu đồ so sánh doanh thu thuần, giá vốn ròng và lợi nhuận gộp. | CONFIRMED |
| RSALES-D057 | Phân biệt giảm giá từng hàng hóa và giảm giá toàn hóa đơn. | CONFIRMED |
| RSALES-D058 | Sử dụng giá và giảm giá lịch sử của hóa đơn. | CONFIRMED |
| RSALES-D059 | Tỷ lệ giảm giá = Tổng giảm giá / Tổng giá trị hàng trước giảm giá; mẫu số bằng 0 hiển thị N/A. | CONFIRMED |
| RSALES-D060 | Không tự coi chênh lệch giá giữa các bảng giá là giảm giá hóa đơn. | CONFIRMED |
| RSALES-D061 | Không đưa Chiết khấu thanh toán vào phạm vi báo cáo này. | CONFIRMED |
| RSALES-D062 | Mặc định thống kê theo ngày bán. | CONFIRMED |
| RSALES-D063 | Biểu đồ thể hiện tổng tiền giảm giá theo thời gian. | CONFIRMED |
| RSALES-D064 | Chỉ lấy dữ liệu từ module Trả hàng của khách. | CONFIRMED |
| RSALES-D065 | Phân biệt giá trị hàng trả, phí trả hàng và tiền thực hoàn. | CONFIRMED |
| RSALES-D066 | Hỗ trợ trả hàng một phần và nhiều lần trên cùng hóa đơn. | CONFIRMED |
| RSALES-D067 | Không tính trùng phiếu trả hoặc khoản hoàn tiền. | CONFIRMED |
| RSALES-D068 | Không tính phiếu trả đã hủy vào chỉ số hiện hành. | CONFIRMED |
| RSALES-D069 | Hàng đổi được phản ánh theo chứng từ bán và trả liên quan, không cộng trùng. | CONFIRMED |
| RSALES-D070 | Chỉ tổng hợp số lượng có đơn vị tương thích. | CONFIRMED |
| RSALES-D071 | Biểu đồ thể hiện giá trị hàng trả theo thời gian. | CONFIRMED |
| RSALES-D072 | Các loại trả hàng còn Pending tiếp tục giữ nguyên trạng thái. | CONFIRMED |
| RSALES-D073 | Thống kê kết quả bán hàng theo người bán của hóa đơn. | CONFIRMED |
| RSALES-D074 | Thu công nợ bởi nhân viên khác không làm thay đổi người được ghi nhận doanh thu bán hàng. | CONFIRMED |
| RSALES-D075 | Giá trị hàng trả được quy về người bán gốc nếu có liên kết hợp lệ. | CONFIRMED |
| RSALES-D076 | Người nhận trả hàng được lưu và hiển thị riêng. | CONFIRMED |
| RSALES-D077 | Nhân viên đã ngừng hoạt động vẫn xuất hiện trong báo cáo lịch sử. | CONFIRMED |
| RSALES-D078 | Sử dụng ID nhân viên để nhóm dữ liệu, không nhóm bằng tên. | CONFIRMED |
| RSALES-D079 | Số hóa đơn tính theo chứng từ duy nhất trong phạm vi kỳ báo cáo. | CONFIRMED |
| RSALES-D080 | Mặc định sắp xếp theo doanh thu thuần giảm dần. | CONFIRMED |
| RSALES-D081 | Biểu đồ doanh thu thuần theo nhân viên. | CONFIRMED |
| RSALES-D082 | Không triển khai lương, hoa hồng, chấm công và thưởng doanh số. | CONFIRMED |
| RSALES-D083 | Chỉ hỗ trợ xuất file trong chế độ Báo cáo. | CONFIRMED |
| RSALES-D084 | Nút Xuất tất cả xuất toàn bộ dữ liệu của mối quan tâm hiện tại theo bộ lọc, bao gồm chi tiết, không chỉ trang đang xem. | CONFIRMED |
| RSALES-D085 | Hỗ trợ PDF, Excel và In. | CONFIRMED |
| RSALES-D086 | Excel chứa các trường tiền và số lượng ở định dạng số. | CONFIRMED |
| RSALES-D087 | Biểu đồ và Báo cáo dùng chung công thức tính toán. | CONFIRMED |
| RSALES-D088 | Bản xem trước, bản in và file xuất cùng sử dụng kết quả dữ liệu đã tạo. | CONFIRMED |
| RSALES-D089 | Không lưu các bản báo cáo thành hồ sơ nghiệp vụ riêng. | CONFIRMED |
| RSALES-D090 | Tách quyền xem doanh thu, giá vốn và lợi nhuận. | CONFIRMED |
| RSALES-D091 | Nhân viên không mặc định được xem báo cáo của tất cả nhân viên khác. | CONFIRMED |
| RSALES-D092 | Tách quyền xem, in và xuất file. | CONFIRMED |
| RSALES-D093 | Kiểm tra phân quyền tại Backend và Frontend. | CONFIRMED |
| RSALES-D094 | Ghi Audit Log khi xuất dữ liệu nhạy cảm. | CONFIRMED |
| RSALES-D095 | Chống tạo yêu cầu xuất file trùng lặp. | CONFIRMED |
| RSALES-D096 | Có trạng thái Loading, Empty, Error và Forbidden. | CONFIRMED |
| RSALES-D097 | Phân biệt dữ liệu bằng 0 với dữ liệu chưa đủ để tính toán. | CONFIRMED |
| RSALES-D098 | Các nghiệp vụ nguồn còn Pending không được coi là đã hoàn thiện khi tổng hợp báo cáo. | CONFIRMED |
| RSALES-D099 | Không khôi phục các chức năng đã loại bỏ từ các module trước. | CONFIRMED |
| RSALES-D100 | Không thay đổi tồn kho, công nợ, hóa đơn hoặc Sổ quỹ khi xem báo cáo. | CONFIRMED |
