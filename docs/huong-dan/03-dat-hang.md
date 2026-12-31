# Đặt hàng (Staff có quyền, Admin)

![Màn lập phiếu đặt](anh/03-dat-hang.png)

1. Vào **Đơn hàng → Đặt hàng**, bấm nút **Đặt hàng**. Màn Bán hàng mở ra ở chế độ đặt hàng.
2. Tìm mã/tên hàng, chọn đúng SKU/đơn vị, điền lượng. Chọn khách đã có hoặc Khách lẻ, người bán và ghi chú nếu cần. Nếu có quyền, dùng Thêm khách nhanh ngay ở ô chọn khách.
3. Xem **Tồn hiện có** tại kết quả và dòng hàng. Nếu lượng đặt sau quy đổi vượt tồn, hệ thống ghi **Đặt vượt tồn**; vẫn được lưu phiếu vì phiếu đặt không giữ hay trừ hàng. Ví dụ tồn 10 thỏi, đặt 1 thùng = 24 thỏi sẽ cảnh báo.
4. Kiểm giá/giảm giá được phép. Bấm **Đặt hàng** để lưu và mở phiếu luôn, hoặc **Lưu tạm** nếu chưa chốt; phiếu tạm thì mở mã DH rồi chọn **Mở phiếu đặt** khi khách đã xác nhận.
5. Đổi khách: mở phiếu, bấm **Chỉnh sửa**, chọn khách mới/Khách lẻ. Chọn lại địa chỉ giao của khách mới vì địa chỉ cũ bị bỏ. Chỉ sửa khách trên phiếu thủ công Nháp/Đang mở chưa từng có cọc, hóa đơn hay đơn giao; cọc hoàn hết vẫn khóa. Staff chỉ sửa phiếu thuộc quyền của mình, cần quyền xem khách. Hàng, giá đã lưu và giảm giá giữ nguyên khi chỉ đổi khách.
6. Phiếu đặt chưa xuất kho, không đồng nghĩa đã bán. Chuyển Admin khi cần nhận/hoàn cọc. Khi SKU trên phiếu Đang mở đã ngừng bán, đọc nhãn **Ngừng kinh doanh**; vẫn được xử lý phiếu nguồn theo quy tắc hiện hành, không lập phiếu bán mới cho SKU đó.
7. Admin nhận cọc ngay khi đặt hàng ở ô **Khách thanh toán**, hoặc sau đó ở tab **Đặt cọc** của phiếu: nhập **Số tiền cọc**, chọn quỹ, lý do, nhập **Tiền khách đưa** nếu khác số cọc. Xem tiền thừa hoặc còn thiếu, xác nhận đã nhận đủ; không ghi số khách đưa vào quỹ.
8. Khi xử lý tại quầy, mở phiếu nguồn và chọn **Xử lý đơn hàng**, chọn **Bán tại quầy** hoặc **Bán giao hàng**, kiểm số còn phải thu sau cọc. Nhập **Tiền mặt khách đưa** nếu đưa khác số còn phải thu; bỏ trống là vừa đủ. Hệ thống khóa xác nhận nếu còn thiếu. Ví dụ cần thu 303.300đ, đưa 350.000đ, trả lại 46.700đ; quỹ chỉ ghi 303.300đ. Giao hàng/COD theo quyền đã cấp, không lập lại đơn website đã nhận.

**Kiểm tra:** mã DH, trạng thái đúng, không xuất kho/thu tiền ngầm; giá gốc 10.000đ trên phiếu vẫn là 10.000đ sau khi giá chung đổi 14.000đ. [Phiếu bị sửa](15-phieu-bi-sua.md).

## Chặng 169

- Danh sách mở mặc định tháng này theo thời gian lập phiếu hiện có, 20 dòng, mới trước. Chọn **Xóa bộ lọc** để xem toàn kỳ; liên kết tới chứng từ cũ không tự ép tháng hiện tại.
- F3 vào tìm hàng, F4 vào tìm khách khi lập phiếu (nếu ô tìm đang có quyền hiển thị). Đóng/mở Tìm nâng cao giữ nội dung chưa gửi; chỉ áp dụng khi bấm Tìm kiếm, không tự gửi khi đóng.

## Chặng 170

Admin xem lịch sử cọc và hoàn cọc ở tab **Đặt cọc** của phiếu: thời gian, người tạo, phương thức, số tiền có dấu và trạng thái. Kể cả phiếu đã đóng, lịch sử chỉ đọc; không sửa phiếu thu cũ hoặc ghi thêm tiền để in lại.

## Bảng giá, gộp phiếu và giao thiếu

- Chọn **Bảng giá** và **Thời gian giao hàng** ngay khi lập phiếu. Lập đơn giao thì ngày này tự điền sang.
- **Gộp phiếu đặt:** tích các phiếu đang mở của cùng một khách trong danh sách, bấm **Gộp đơn**, chọn phiếu chính. Giá, giảm giá và tiền cọc được giữ nguyên; phiếu cũ thành **Đã gộp**.
- **Giao thiếu:** ở màn xử lý đơn hàng, giảm **Số lượng lấy** trên từng dòng xuống số thực giao. Màn hiện khối **Kết thúc đơn đặt hàng**, nhập **Lý do** rồi lập hóa đơn. Tài khoản chỉ có quyền giao hàng thì tích **Giao thiếu và kết thúc phần còn lại** ngay trong phiếu. Phần chưa giao kết thúc; khách muốn lấy tiếp thì lập phiếu mới.
- Còn dư cọc thì màn xử lý báo **Còn cọc chưa hoàn**. Admin hoàn ở tab **Đặt cọc** của phiếu.
- Admin sửa được **ngày đặt**, không chọn ngày tương lai. Ngày của phiếu cọc và hóa đơn không đổi.
