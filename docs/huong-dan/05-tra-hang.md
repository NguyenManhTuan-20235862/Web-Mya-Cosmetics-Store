# Tiếp nhận hàng trả

![Màn Trả hàng bán](anh/05-tra-hang.png)

**Staff được cấp quyền** (nhóm **Giao hàng và trả hàng**): **Xem phiếu trả của hóa đơn được xem** và **Nhận hàng khách trả**. Đơn giao phải được Admin xác nhận COD trước khi nhận trả. Còn khoản phải hoàn thì phiếu hiện **Chờ Admin hoàn tiền**; Staff không tự chi quỹ.

**Staff có quyền hoặc Admin (bước 4 chỉ Admin):**
1. Vào **Đơn hàng → Trả hàng bán**, bấm **Lập phiếu trả**, nhập mã HD rồi **Tìm hóa đơn gốc**. Mã khớp thì hóa đơn được chọn sẵn. Đơn giao xử lý trong chi tiết Vận đơn.
2. Đối chiếu lượng còn trả, giá trị hàng, hàng thực tế còn bán được. Nhập lượng và lý do, xác nhận sau khi nhận hàng, chọn **Ghi nhận hàng trả**.
3. Kiểm mã TH, giảm nợ/nghĩa vụ hoàn. Nhận hàng chưa phải hoàn tiền.
4. Bấm **Quay lại**, mở phiếu TH, chọn tab **Hoàn tiền**, chọn phiếu thu nguồn, quỹ thực chi; chỉ ghi phiếu chi khi thực hoàn. Đơn giao hoàn theo nguồn thu trong Vận đơn, không hoàn phí giao thành tiền hàng.

**Kiểm tra:** không vượt lượng còn trả; hàng trả và hoàn tiền tách biệt, không lặp.

![Màn nhận trả khi Staff được cấp quyền](anh/21-tra-hang-staff.png)

## Đổi hàng (Admin)

![Màn đổi hàng](anh/22-doi-hang.png)

1. **Trả hàng bán → Đổi hàng (F7)**, tìm hóa đơn gốc, nhập lượng khách trả, chọn hàng đổi lấy.
2. **Tính chênh lệch**. Tiền hàng trả trừ vào nợ còn lại của hóa đơn cũ trước, phần còn lại bù cho hàng mới. Màn hình hiện rõ khách trả thêm hay được hoàn bao nhiêu.
3. Nhập lý do, xác nhận đã nhận hàng và thu đủ, **Ghi nhận đổi hàng**. Có một phiếu trả và một hóa đơn mới.

## Trả nhanh, khách không còn hóa đơn (Admin)

**Trả hàng bán → Trả nhanh**: chọn hàng, số lượng, giá hoàn, quỹ chi và lý do bắt buộc. Không trừ vào công nợ của khách. Còn hóa đơn thì dùng cách trả hàng ở trên.
