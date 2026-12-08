# Phân tích tham chiếu — Danh sách phiếu kiểm kho

> **Lưu ý:** Đây là tài liệu quan sát ban đầu. Các đề xuất chưa chốt trong file này (chọn một người tạo, giữ mã phiếu, chỉ XLSX...) không còn là yêu cầu triển khai. Xem [SCR-IC-001 v1.0](../../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md).

## Phạm vi

- **Hàng hóa** là nhóm menu, không có trang đích riêng. **Kiểm kho** là một trang con. Ảnh 1 còn cho thấy Danh sách hàng hóa và Thiết lập giá, sẽ phân tích theo từng màn hình.
- Theo yêu cầu của shop, bỏ hai mục menu **Xuất dùng nội bộ** và **Xuất hủy**.
- Phân tích này bao gồm danh sách, bộ lọc, chi tiết mở trong bảng, tùy chỉnh cột và xuất file. Nút **+ Kiểm kho** mở màn hình riêng theo ảnh 6. Quy tắc lập phiếu thuộc bước tiếp theo.
- Dùng ảnh làm tham chiếu thao tác. Giao diện áp dụng thành phần và nhận diện Mya.

## Ảnh 2 và 4 — Danh sách, tìm kiếm và bộ lọc

| Thành phần | Quan sát từ ảnh | Đề xuất cho Mya |
|---|---|---|
| Tìm kiếm | Ô tìm theo mã phiếu kiểm, có biểu tượng tinh chỉnh bên cạnh | Tìm mã phiếu trong phạm vi các bộ lọc đang chọn. Hành vi của biểu tượng tinh chỉnh cần xác nhận trước khi đưa vào phạm vi |
| Ngày tạo | Hai chế độ loại trừ nhau: kỳ có sẵn (ảnh đang chọn Tháng này) và Tùy chỉnh | Mặc định Tháng này theo giờ Việt Nam. Khoảng tùy chỉnh tính đủ hai ngày đầu và cuối. Danh sách kỳ có sẵn cần chốt |
| Trạng thái | Phiếu tạm và Đã cân bằng kho đang được chọn, Đã hủy đang bỏ chọn | Dùng trạng thái OR trong nhóm, kết hợp AND với mã phiếu, ngày và người tạo. Khi bỏ hết trạng thái, đề xuất bỏ điều kiện lọc trạng thái |
| Người tạo | Ô chọn người tạo có danh sách gợi ý | Lọc theo ID người tạo và hiển thị tên. Đề xuất chọn một người ở bản đầu |
| Dòng phiếu | Có checkbox, biểu tượng sao và mã phiếu. Những phiếu nhìn thấy có thời gian giảm dần | Mặc định mới nhất trước theo ngày tạo. Checkbox và thao tác mở chi tiết hoạt động độc lập. Nghiệp vụ đánh dấu sao cần xác nhận |
| Thanh công cụ | Có + Kiểm kho, Xuất file, nút sáu gạch, biểu tượng cài đặt và trợ giúp | Giữ ba thao tác đã mô tả. Quyền xem, tạo và xuất cần được kiểm tra riêng ở API |

Đề xuất phân trang phía máy chủ. Khi đổi tìm kiếm hoặc bộ lọc, về trang đầu và đóng chi tiết nếu phiếu không còn trong kết quả hiển thị. Có trạng thái đang tải, chưa có phiếu, không có kết quả phù hợp, lỗi có thử lại và thiếu quyền.

## Ảnh 3 — Mở chi tiết ngay trong bảng

- Bấm dòng hoặc điều khiển cạnh mã phiếu để mở vùng chi tiết ngay tại vị trí phiếu. Đề xuất mở một phiếu mỗi lần, giữ bộ lọc và trang hiện tại, cho phép đóng bằng cùng điều khiển. Điều khiển mở hỗ trợ bàn phím và công bố trạng thái đóng/mở.
- Khối **Thông tin** hiển thị mã, trạng thái, người/ngày tạo và người/ngày cân bằng nếu có. Bảng dòng hàng gồm **Mã hàng**, **Tên hàng**, **Tồn kho**, **Thực tế**, **SL lệch**, với hai ô tìm theo mã và tên ngay trong phiếu. Đề xuất việc tìm dòng chỉ ảnh hưởng bảng con, giữ số tổng của toàn phiếu.
- Phần dưới có ghi chú và bốn tổng số lượng: thực tế, lệch tăng, lệch giảm và chênh lệch. Với phiếu đã cân bằng, đề xuất hiển thị số tồn đã dùng khi cân bằng từ dữ liệu đã chốt. Tồn hiện tại có thể đã thay đổi sau đó.
- Ảnh cho thấy **Hủy**, **Sao chép**, **Xuất file**, **Lưu** và **In**. Cần chốt quyền và trạng thái cho từng nút, nội dung được sửa bằng **Lưu**, cũng như xử lý điều chỉnh tồn nếu cho phép hủy phiếu đã cân bằng. Ghi chú mẫu trong ảnh đề cập phiếu tạo tự động. Đây là hành vi quan sát được ở hệ tham chiếu, chưa phải yêu cầu của Mya.
- Công thức số lượng đề xuất theo từng dòng: **SL lệch = Thực tế − Tồn đối chiếu**. Lệch tăng là tổng phần dương, lệch giảm là tổng độ lớn phần âm, chênh lệch thuần bằng tăng trừ giảm. Ví dụ trong ảnh có tồn −5, thực tế 11 và lệch tăng 16.

## Ảnh 5 — Tùy chỉnh cột

Nút sáu gạch mở danh sách cột. Tick cột nào thì bảng hiển thị cột đó.

| Trạng thái nhìn thấy trong ảnh | Cột |
|---|---|
| Đã tick | Mã kiểm kho, Thời gian, Tổng thực tế, Tổng chênh lệch, SL lệch tăng, SL lệch giảm, Ngày cân bằng, SL thực tế, Ghi chú, Trạng thái |
| Chưa tick | Người tạo, Người cân bằng, Tổng giá trị lệch, Tổng giá trị tăng, Tổng giá trị giảm |

Đề xuất cập nhật bảng ngay khi tick và giữ mã phiếu luôn hiển thị để mở chi tiết. Cần chốt bộ cột mặc định, phạm vi lưu cấu hình và khả năng đặt lại. Ảnh cho thấy **Tổng thực tế** và **SL thực tế** là hai cột khác nhau. Cần xác nhận **Tổng thực tế** có phải giá trị tiền, nguồn đơn giá và thời điểm chốt giá. Đồng thời cần xác nhận **Tổng chênh lệch** là số lượng thuần hay tổng độ lớn chênh lệch. Chưa đưa các nhãn này vào hợp đồng dữ liệu khi định nghĩa còn mở.

## Xuất file

Hai lựa chọn đã xác nhận là **Xuất file tổng quan** và **Xuất file chi tiết**.

| Loại | Cấu trúc đề xuất |
|---|---|
| Tổng quan | Một dòng mỗi phiếu với thông tin phiếu, trạng thái và các số tổng đã chốt |
| Chi tiết | Một dòng mỗi mặt hàng trong phiếu, lặp mã phiếu để đối soát. Gồm SKU, tên hàng, tồn đối chiếu, thực tế và chênh lệch |

Đề xuất XLSX. Khi chưa chọn phiếu, xuất toàn bộ kết quả khớp bộ lọc qua các trang. Khi đã chọn phiếu, xuất các phiếu được chọn và hiển thị số lượng trước khi thực thi. Đề xuất schema xuất cố định theo từng loại. Cần chốt phạm vi xuất, cột xuất, cách biểu diễn phiếu chưa có dòng và hành vi nút xuất trong vùng chi tiết.

## Đối chiếu Mya và phụ thuộc

- Tài liệu nghiệp vụ đã mô tả snapshot tồn, phiếu tạm và cân bằng có kiểm tra xung đột. Qua đối chiếu route web, các module server và OpenAPI, Kiểm kho đang ở roadmap. Khi triển khai danh sách cần hợp đồng cho truy vấn phân trang/lọc, chi tiết phiếu, nguồn chọn người tạo và hai kiểu xuất file. Quyền xuất và xử lý lỗi phải có ở API.
- Phụ thuộc **Hàng hóa** về SKU và đơn vị cơ sở. **DEP-DASH-006** tiếp tục trỏ tới Hàng hóa cho SKU, phân loại, đơn vị cơ sở và ngừng kinh doanh. Kiểm kho là nguồn biến động tồn sau cân bằng, vì vậy cần đối chiếu riêng nguồn dữ liệu và thời điểm cập nhật tổng quan tồn kho của Dashboard khi chốt luồng cân bằng.
- Trước khi chốt đặc tả danh sách, ưu tiên xác nhận: (1) ý nghĩa và cách tính các cột tổng, (2) phạm vi và dữ liệu mỗi kiểu xuất, (3) quyền và thao tác hợp lệ theo trạng thái, (4) mặc định và cách lưu tùy chọn bảng.
