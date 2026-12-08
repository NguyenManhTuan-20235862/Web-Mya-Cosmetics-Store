# Thiết lập Hàng hóa — AC/TC v1.0

105 tiêu chí nghiệm thu truy vết từng quyết định. Đây là kế hoạch kiểm thử, **NOT RUN**. Với D075 kiểm tra không bật lô/HSD, không kiểm thử chức năng lô chưa có. D83–84 kiểm tra chính sách/điểm điều hướng khi màn đích được đặc tả; chưa có màn đích thì BLOCKED.

| AC | TC | Điều kiện nghiệm thu / kết quả mong đợi |
|---|---|---|
| AC-SGO-001 | TC-SGO-001 | Chỉ chủ shop (Admin) được truy cập Thiết lập Hàng hóa. |
| AC-SGO-002 | TC-SGO-002 | Nút bánh răng tại các trang nghiệp vụ Hàng hóa điều hướng đến thiết lập tương ứng. |
| AC-SGO-003 | TC-SGO-003 | Giữ bố cục sidebar bên trái, nội dung ở giữa và mục lục điều hướng bên phải. |
| AC-SGO-004 | TC-SGO-004 | Mục lục bên phải tự cập nhật theo vị trí cuộn trang. |
| AC-SGO-005 | TC-SGO-005 | Thanh tìm kiếm hỗ trợ tiếng Việt có dấu và không dấu. |
| AC-SGO-006 | TC-SGO-006 | Kết quả tìm kiếm cho phép điều hướng trực tiếp đến chức năng thiết lập tương ứng. |
| AC-SGO-007 | TC-SGO-007 | Hiển thị số lượng đơn vị tính, thuộc tính, nhóm hàng, thương hiệu và vị trí hiện có. |
| AC-SGO-008 | TC-SGO-008 | Khi chưa có dữ liệu, hiển thị trạng thái trống và nút tạo mới tương ứng. |
| AC-SGO-009 | TC-SGO-009 | Giữ nút quay lại từ các trang danh mục con về Thiết lập Hàng hóa. |
| AC-SGO-010 | TC-SGO-010 | Bỏ quảng cáo, hotline KiotViet, thông báo dùng thử và liên kết hướng dẫn của KiotViet. |
| AC-SGO-011 | TC-SGO-011 | Mã vạch hàng hóa luôn được hỗ trợ, không có công tắc tắt toàn hệ thống. |
| AC-SGO-012 | TC-SGO-012 | Không bắt buộc mọi SKU phải có mã vạch. |
| AC-SGO-013 | TC-SGO-013 | Giữ quy tắc kiểm tra trùng mã vạch đã chốt trong module Hàng hóa. |
| AC-SGO-014 | TC-SGO-014 | Bỏ chức năng tự động gợi ý tên, mã, mô tả và hình ảnh từ cơ sở dữ liệu KiotViet. |
| AC-SGO-015 | TC-SGO-015 | Không xây dựng thêm hệ thống AI gợi ý thông tin hàng hóa trong phạm vi hiện tại. |
| AC-SGO-016 | TC-SGO-016 | Giữ trang quản lý danh mục đơn vị tính. |
| AC-SGO-017 | TC-SGO-017 | Đơn vị tính luôn được hỗ trợ, không cho tắt toàn hệ thống. |
| AC-SGO-018 | TC-SGO-018 | Bổ sung nút + Tạo đơn vị tính ngay tại trang này. |
| AC-SGO-019 | TC-SGO-019 | Form tạo gồm tên đơn vị tính, Bỏ qua và Lưu. |
| AC-SGO-020 | TC-SGO-020 | Tên đơn vị tính bắt buộc, không trùng sau khi chuẩn hóa khoảng trắng và chữ hoa/thường. |
| AC-SGO-021 | TC-SGO-021 | Danh sách hiển thị tên đơn vị tính, số hàng hóa đang sử dụng và thao tác. |
| AC-SGO-022 | TC-SGO-022 | Cho phép chỉnh sửa tên đơn vị tính, giữ nguyên ID liên kết. |
| AC-SGO-023 | TC-SGO-023 | Chỉ cho xóa đơn vị tính chưa được tham chiếu bởi hàng hóa hoặc giao dịch. |
| AC-SGO-024 | TC-SGO-024 | Hệ số quy đổi được thiết lập tại từng hàng hóa, không đặt chung cho toàn bộ đơn vị tính. |
| AC-SGO-025 | TC-SGO-025 | Không thay đổi hệ số quy đổi, số lượng tồn kho hoặc dữ liệu chứng từ khi đổi tên đơn vị tính. |
| AC-SGO-026 | TC-SGO-026 | Giữ trang quản lý thuộc tính. |
| AC-SGO-027 | TC-SGO-027 | Thuộc tính luôn được hỗ trợ nhưng không bắt buộc sử dụng cho mọi sản phẩm. |
| AC-SGO-028 | TC-SGO-028 | Giữ nút Tạo thuộc tính. |
| AC-SGO-029 | TC-SGO-029 | Form tạo thuộc tính chỉ yêu cầu tên thuộc tính như ảnh 4. |
| AC-SGO-030 | TC-SGO-030 | Không cho tạo thuộc tính trùng tên. |
| AC-SGO-031 | TC-SGO-031 | Cho phép tìm kiếm và chỉnh sửa tên thuộc tính. |
| AC-SGO-032 | TC-SGO-032 | Giá trị thuộc tính được khai báo khi tạo hoặc chỉnh sửa hàng hóa. |
| AC-SGO-033 | TC-SGO-033 | Đổi tên thuộc tính không làm thay đổi SKU, mã vạch, giá bán hoặc tồn kho. |
| AC-SGO-034 | TC-SGO-034 | Chỉ cho xóa thuộc tính chưa được sử dụng hoặc tham chiếu trong giao dịch. |
| AC-SGO-035 | TC-SGO-035 | Không tự động tạo, gộp hoặc xóa biến thể SKU khi chỉnh sửa danh mục thuộc tính. |
| AC-SGO-036 | TC-SGO-036 | Giữ mô hình nhóm hàng dạng cây cha – con. |
| AC-SGO-037 | TC-SGO-037 | Cho phép mở rộng và thu gọn nhóm cha. |
| AC-SGO-038 | TC-SGO-038 | Danh sách gồm Tên nhóm hàng, SL hàng hóa và Thao tác. |
| AC-SGO-039 | TC-SGO-039 | SL hàng hóa tính theo hàng hóa được gán trực tiếp vào nhóm, không cộng nhóm con. Dùng thống nhất quy ước đếm của module Hàng hóa. |
| AC-SGO-040 | TC-SGO-040 | Form tạo nhóm hàng gồm Tên nhóm hàng và Nhóm cha. |
| AC-SGO-041 | TC-SGO-041 | Không chọn nhóm cha thì tạo nhóm cấp cao nhất. |
| AC-SGO-042 | TC-SGO-042 | Tên nhóm hàng bắt buộc và không trùng trong cùng một cấp, cùng nhóm cha. |
| AC-SGO-043 | TC-SGO-043 | Cho phép chỉnh sửa tên và thay đổi nhóm cha. |
| AC-SGO-044 | TC-SGO-044 | Không cho chọn chính nó hoặc nhóm con của nó làm nhóm cha, tránh vòng lặp. |
| AC-SGO-045 | TC-SGO-045 | Giữ popup Đổi thứ tự hiển thị nhóm hàng. |
| AC-SGO-046 | TC-SGO-046 | Cho phép kéo thả để thay đổi thứ tự các nhóm cùng cấp. |
| AC-SGO-047 | TC-SGO-047 | Kéo thả chỉ thay đổi thứ tự, không tự động thay đổi nhóm cha. |
| AC-SGO-048 | TC-SGO-048 | Thứ tự hiển thị được áp dụng thống nhất tại các bộ lọc nhóm hàng trên toàn hệ thống. |
| AC-SGO-049 | TC-SGO-049 | Không cho xóa nhóm đang chứa hàng hóa hoặc có nhóm con. |
| AC-SGO-050 | TC-SGO-050 | Xóa nhóm không được dẫn đến xóa hàng hóa, SKU, tồn kho hoặc chứng từ liên quan. |
| AC-SGO-051 | TC-SGO-051 | Giữ trang quản lý thương hiệu. |
| AC-SGO-052 | TC-SGO-052 | Form tạo thương hiệu gồm tên thương hiệu, Bỏ qua và Lưu. |
| AC-SGO-053 | TC-SGO-053 | Tên thương hiệu bắt buộc và không được trùng. |
| AC-SGO-054 | TC-SGO-054 | Danh sách gồm tên thương hiệu, số hàng hóa sử dụng và thao tác. |
| AC-SGO-055 | TC-SGO-055 | Cho phép tìm kiếm, tạo mới và chỉnh sửa thương hiệu. |
| AC-SGO-056 | TC-SGO-056 | Mỗi hàng hóa được gán tối đa một thương hiệu theo baseline đã chốt. |
| AC-SGO-057 | TC-SGO-057 | Không cho xóa thương hiệu đang được sử dụng. |
| AC-SGO-058 | TC-SGO-058 | Đổi tên thương hiệu cập nhật thông tin danh mục hiện tại, không thay đổi giá trị giao dịch lịch sử. |
| AC-SGO-059 | TC-SGO-059 | Giữ chức năng quản lý vị trí lưu trữ. |
| AC-SGO-060 | TC-SGO-060 | Form tạo vị trí gồm tên vị trí, Bỏ qua và Lưu. |
| AC-SGO-061 | TC-SGO-061 | Tên vị trí bắt buộc và không được trùng. |
| AC-SGO-062 | TC-SGO-062 | Danh sách gồm tên vị trí, số hàng hóa sử dụng và thao tác. |
| AC-SGO-063 | TC-SGO-063 | Cho phép tìm kiếm và chỉnh sửa vị trí. |
| AC-SGO-064 | TC-SGO-064 | Một SKU có thể được gán nhiều vị trí trong cùng một kho. |
| AC-SGO-065 | TC-SGO-065 | Vị trí chỉ hỗ trợ tìm kiếm, sắp xếp và kiểm kê, không tạo tồn kho độc lập theo từng kệ. |
| AC-SGO-066 | TC-SGO-066 | Không cho xóa vị trí đang được hàng hóa sử dụng. |
| AC-SGO-067 | TC-SGO-067 | Chỉ sử dụng phương pháp giá vốn bình quân gia quyền di động đã chốt. |
| AC-SGO-068 | TC-SGO-068 | Bỏ lựa chọn Giá vốn cố định. |
| AC-SGO-069 | TC-SGO-069 | Hiển thị phương pháp tính giá vốn dưới dạng thông tin chỉ đọc, kể cả đối với Admin. |
| AC-SGO-070 | TC-SGO-070 | Việc tính lại giá vốn tuân theo nghiệp vụ kho đã đặc tả, không xử lý riêng tại trang Thiết lập. |
| AC-SGO-071 | TC-SGO-071 | Không cho sửa trực tiếp giá vốn lịch sử từ trang Thiết lập. |
| AC-SGO-072 | TC-SGO-072 | Không cho bán hàng hoặc xuất hàng vượt số lượng tồn kho khả dụng. |
| AC-SGO-073 | TC-SGO-073 | Backend phải kiểm tra lại tồn kho trước khi xác nhận giao dịch, không chỉ kiểm tra trên giao diện. |
| AC-SGO-074 | TC-SGO-074 | Phiếu đặt hàng không làm thay đổi tồn kho và không giữ hàng. |
| AC-SGO-075 | TC-SGO-075 | Quản lý theo lô và hạn sử dụng để Pending, chưa cho bật khi nghiệp vụ liên quan chưa được đặc tả đầy đủ. |
| AC-SGO-076 | TC-SGO-076 | Bỏ bảo hành hàng hóa. |
| AC-SGO-077 | TC-SGO-077 | Bỏ bảo trì hàng hóa. |
| AC-SGO-078 | TC-SGO-078 | Bỏ yêu cầu sửa chữa. |
| AC-SGO-079 | TC-SGO-079 | Bỏ sản xuất hàng hóa. |
| AC-SGO-080 | TC-SGO-080 | Bỏ quản lý nguyên liệu và định mức sản xuất. |
| AC-SGO-081 | TC-SGO-081 | Bỏ phân quyền nhân viên theo từng nhóm hàng. |
| AC-SGO-082 | TC-SGO-082 | Giữ phân quyền theo module và hành động nghiệp vụ tại Quản lý người dùng. |
| AC-SGO-083 | TC-SGO-083 | Giữ mục Cho phép thay đổi thời gian giao dịch dưới dạng liên kết đến Thiết lập Đơn hàng. |
| AC-SGO-084 | TC-SGO-084 | Chỉ có một nơi định nghĩa chính sách thay đổi thời gian giao dịch, tránh cấu hình mâu thuẫn. |
| AC-SGO-085 | TC-SGO-085 | Hiển thị chính sách không cho xuất vượt tồn kho dưới dạng chỉ đọc. |
| AC-SGO-086 | TC-SGO-086 | Không tạo thêm cấu hình quản lý đa chi nhánh hoặc đa kho. |
| AC-SGO-087 | TC-SGO-087 | Không hiển thị các thiết lập chưa được hỗ trợ dưới dạng công tắc có thể bật. |
| AC-SGO-088 | TC-SGO-088 | Các danh mục thiết lập là nguồn dữ liệu dùng chung duy nhất. |
| AC-SGO-089 | TC-SGO-089 | Không tạo bảng danh mục riêng cho từng module nghiệp vụ. |
| AC-SGO-090 | TC-SGO-090 | Sau khi tạo danh mục thành công, các dropdown liên quan phải nhận được dữ liệu mới. |
| AC-SGO-091 | TC-SGO-091 | Tái sử dụng chức năng tạo nhanh danh mục tại form Hàng hóa theo quyền đã chốt, không cấp thêm quyền cho nhân viên. |
| AC-SGO-092 | TC-SGO-092 | Khi chỉnh sửa danh mục, giữ nguyên ID nội bộ. |
| AC-SGO-093 | TC-SGO-093 | Kiểm tra dữ liệu trùng lặp tại cả frontend và backend. |
| AC-SGO-094 | TC-SGO-094 | Tự động loại bỏ khoảng trắng thừa khi nhập tên danh mục. |
| AC-SGO-095 | TC-SGO-095 | Đề xuất giới hạn tên danh mục tối đa 100 ký tự. |
| AC-SGO-096 | TC-SGO-096 | Nút Lưu chỉ hoạt động khi dữ liệu hợp lệ. |
| AC-SGO-097 | TC-SGO-097 | Nút Bỏ qua không làm thay đổi dữ liệu. |
| AC-SGO-098 | TC-SGO-098 | Cảnh báo khi đóng form có nội dung đã thay đổi nhưng chưa lưu. |
| AC-SGO-099 | TC-SGO-099 | Chống tạo trùng bản ghi khi nhấn nút Lưu nhiều lần. |
| AC-SGO-100 | TC-SGO-100 | Hiển thị popup xác nhận trước khi xóa danh mục. |
| AC-SGO-101 | TC-SGO-101 | Kiểm tra liên kết dữ liệu tại backend trước khi thực hiện xóa. |
| AC-SGO-102 | TC-SGO-102 | Ghi lịch sử tạo, sửa, xóa và thay đổi thứ tự danh mục. |
| AC-SGO-103 | TC-SGO-103 | Lịch sử thao tác lưu người thực hiện, thời gian, dữ liệu trước và sau thay đổi. |
| AC-SGO-104 | TC-SGO-104 | Xử lý đầy đủ trạng thái Loading, Empty, Error và Success. |
| AC-SGO-105 | TC-SGO-105 | Mọi thay đổi danh mục không được trực tiếp phát sinh giao dịch kho, công nợ hoặc sổ quỹ. |

## Kịch bản liên module (planned, NOT RUN)

| TC | Given / When / Then |
|---|---|
| TC-SGO-X01 | Given Staff không có quyền Admin; when truy cập URL và API thiết lập trực tiếp; then bị từ chối, không ghi dữ liệu. |
| TC-SGO-X02 | Given tên đã tồn tại; when gửi đồng thời 2 request tạo tên trùng sau chuẩn hóa; then không có bản ghi trùng; lỗi được hiển thị. |
| TC-SGO-X03 | Given A có con B; when chuyển A xuống B; then từ chối, cây giữ nguyên. |
| TC-SGO-X04 | Given danh mục đang được SKU hoặc chứng từ tham chiếu; when yêu cầu xóa trái quy tắc; then không xóa, không phát sinh ledger. |
| TC-SGO-X05 | Given SKU có nhiều đơn vị bán/vị trí; when đổi tên danh mục; then SKU ID, giá, hệ số và tồn giữ nguyên. |
| TC-SGO-X06 | Given hai phiên mua cùng SKU và tồn không đủ cho cả hai; when đồng thời xác nhận bán; then không tạo tồn âm mới theo SFB-01; phiếu đặt vẫn không giữ/trừ tồn. |
| TC-SGO-X07 | Given form có thay đổi; when Bỏ qua hoặc đóng sau xác nhận; then không lưu; khi Lưu thành công audit có actor, thời gian, trước/sau. |
| TC-SGO-X08 | Given lô/HSD Pending; when mở Thiết lập; then không có công tắc hoạt động hoặc endpoint có thể bật trái phạm vi. |
| TC-SGO-X09 | Given giá vốn/tồn âm lịch sử; when mở Thiết lập; then không chỉnh sửa tự động hoặc chuyển WAC sang giá cố định. |
| TC-SGO-X10 | Given đổi thứ tự nhóm; when mở lọc nhóm ở Hàng hóa/Kiểm kho/Báo cáo; then thấy thứ tự mới, quan hệ cha con không đổi. |
