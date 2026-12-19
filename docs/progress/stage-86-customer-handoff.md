# Chặng 86: Bàn giao kỹ thuật cụm Khách hàng

## Phạm vi có thể kiểm thử trên môi trường thử

| Chặng | Kết quả |
| --- | --- |
| 81 | Danh mục thật, tìm kiếm/lọc/phân trang, xem chi tiết, tách quyền thông tin liên hệ. |
| 82 | Thêm/sửa hồ sơ, mã KH từ bộ đếm DB-14, cảnh báo số điện thoại dùng chung, chống tạo lặp, chống ghi đè. |
| 83 | Địa chỉ hồ sơ và nhận hàng tách biệt, địa giới hợp lệ, một mặc định, ngừng/kích hoạt lại và giữ nguyên hồ sơ. |
| 84 | Thiết lập trường bắt buộc toàn cửa hàng (chủ shop), quyền xuất riêng, CSV/XLSX theo các dòng chọn hoặc bộ lọc. Tệp gồm mã, tên, trạng thái, ngày tạo; không có thông tin liên hệ, số định danh hoặc công nợ. |
| 85 | [Nguồn chưa sẵn sàng](./stage-85-customer-ledger-readiness.md). Chưa bật lịch sử/công nợ/thu nợ. |
| 86 | Rà đối chiếu quyền và dữ liệu, kiểm hồi quy, bàn giao. Không đánh dấu nghiệm thu nghiệp vụ thay chủ shop. |

## Kết quả kiểm thử kỹ thuật

- OpenAPI sinh lại client; lint, typecheck, build và 62 ca unit đều đạt.
- 20 ca tích hợp PostgreSQL 18 đạt: tạo/sửa, cảnh báo trùng, ghi lặp, xung đột, địa chỉ mặc định, thu hồi quyền, thiết lập và export; hồi quy Nhà cung cấp, Nhập hàng và bảng giá.
- 28 ca Chromium UI đạt, có kiểm 390/768/1440 px và các trang Thiết lập. CI PR nền phát hiện tràn thanh điều hướng ở 768 px và kỳ vọng cũ chỉ có 5 mục; đã sửa và chạy lại 21 ca liên quan, gồm 3 ca CI báo đỏ, đều đạt cục bộ.
- 1 E2E Chromium + API + PostgreSQL đạt: cấp quyền, tìm khách, bật trường bắt buộc, tạo khách dùng chung số, lưu địa chỉ mặc định, tải CSV.

## Hồi quy sau review PR #17 và #18

- [x] B01 · Khi kết nối lại, bản nháp địa chỉ giữ phiên bản lúc mở. Ca Chromium kiểm tra phiên bản gửi đi và nội dung còn lại sau lỗi 409.
- [x] M01 · Khi mất phản hồi, sửa nội dung rồi gặp xung đột, gửi lại dữ liệu ban đầu vẫn dùng cùng mã yêu cầu. Đã kiểm ba lần gửi trên Chromium với API giả lập.
- [x] B02 · Với khách hiện có, cập nhật địa chỉ qua hồ sơ cũng cần quyền `customer.address.edit`. Đã kiểm từ chối, cấp và thu hồi quyền trên PostgreSQL 18. Nếu địa chỉ bắt buộc còn thiếu, form báo cho người thiếu quyền biết và khóa lưu. Tạo mới vẫn dùng quyền tạo hồ sơ.

Hồi quy cục bộ sau khi ghép hai nhánh đạt 62 ca unit, 13 ca Chromium của Khách hàng và Dashboard, 7 ca tích hợp trong hai bộ Khách hàng. Ca đối chiếu riêng cho B02 cũng đạt.

## Kịch bản chủ shop có thể kiểm

1. Tạo một hồ sơ có điện thoại dùng chung. Bỏ qua lần cảnh báo thì không tạo, xác nhận thì có một hồ sơ với mã KH riêng. Gõ lại nội dung sau lỗi mạng không được tạo thêm bản ghi.
2. Mở cùng hồ sơ bằng hai phiên. Sau khi một phiên sửa hoặc thay địa chỉ, phiên còn lại phải tải lại trước khi lưu. Thêm hai địa chỉ nhận hàng, đặt mặc định, ngừng địa chỉ đang mặc định và xác nhận không còn địa chỉ mặc định giả. Ngừng và kích hoạt lại khách không xóa địa chỉ.
3. Bật điện thoại chính hoặc địa chỉ hồ sơ là bắt buộc. Hồ sơ cũ vẫn đọc được, không tự đổi; khi lưu thay đổi phải bổ sung trường đang thiếu. Staff không đổi được thiết lập bằng API.
4. Dùng Staff chỉ có quyền xem, rồi lần lượt cấp/thu hồi liên hệ và xuất file. Danh sách và tìm kiếm tuân theo quyền. File theo chọn hoặc bộ lọc không chứa điện thoại, địa chỉ, giấy tờ hay công nợ.

Chưa triển khai nhập file, xóa thật, nhóm/loyalty, dữ liệu xuất hóa đơn nhạy cảm hoặc bắt buộc trường ở các luồng bán/đặt/import chưa tích hợp. DB-10/BE-13/FE-11 chưa đóng toàn bộ phần nghiệp vụ liên kết. Không áp migration lên dữ liệu thật, không deploy.
