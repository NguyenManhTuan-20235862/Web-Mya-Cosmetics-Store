# Tiếp nhận hàng trả

![Màn Trả hàng](anh/05-tra-hang.png)

**Staff được cấp quyền** (nhóm **Giao hàng và trả hàng**): **Xem phiếu trả của hóa đơn được xem** và **Nhận hàng khách trả**. Đơn giao phải được Admin xác nhận COD trước khi nhận trả. Còn khoản phải hoàn thì phiếu hiện **Chờ Admin hoàn tiền**; Staff không tự chi quỹ.

**Staff có quyền hoặc Admin (bước 4 chỉ Admin):**
1. Vào **Đơn hàng → Trả hàng**, bấm nút **Trả hàng**. Trong hộp **Chọn hóa đơn trả hàng**, nhập mã HD, **Tìm kiếm** rồi **Chọn**. Đơn giao xử lý trong chi tiết Vận đơn.
2. Đối chiếu lượng còn trả, giá trị hàng, hàng thực tế còn bán được. Nhập lượng và lý do, tích đã nhận đủ hàng, bấm **Trả hàng (F9)**.
3. Kiểm mã TH, giảm nợ/nghĩa vụ hoàn. Nhận hàng chưa phải hoàn tiền.
4. Bấm **Xem phiếu trả**, mở phiếu TH, chọn tab **Hoàn tiền**, chọn phiếu thu nguồn, quỹ thực chi; chỉ ghi phiếu chi khi thực hoàn. Đơn giao hoàn theo nguồn thu trong Vận đơn, không hoàn phí giao thành tiền hàng.

**Kiểm tra:** không vượt lượng còn trả; hàng trả và hoàn tiền tách biệt, không lặp.

![Màn nhận trả khi Staff được cấp quyền](anh/21-tra-hang-staff.png)

## Đổi hàng (Admin)

![Màn đổi hàng](anh/22-doi-hang.png)

1. Chọn hóa đơn gốc như trên, nhập lượng khách trả, rồi tìm hàng khách lấy ở ô **Tìm hàng đổi (F7)**.
2. Chênh lệch tự tính. Tiền hàng trả trừ vào nợ còn lại của hóa đơn cũ trước, phần còn lại bù cho hàng mới. Màn hình hiện rõ khách trả thêm hay được hoàn bao nhiêu.
3. Nhập lý do, tích xác nhận đã nhận hàng và thu đủ, bấm **Trả hàng (F9)**. Có một phiếu trả và một hóa đơn mới.

## Trả nhanh, khách không còn hóa đơn (Admin)

**Trả hàng → nút Trả hàng → Trả nhanh**: chọn hàng, số lượng, giá trả lại, quỹ chi và lý do bắt buộc. Không trừ vào công nợ của khách. Còn hóa đơn thì dùng cách trả hàng ở trên.
