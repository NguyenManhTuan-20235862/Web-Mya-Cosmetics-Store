# Tiếp nhận hàng trả

![Màn Trả hàng bán](anh/05-tra-hang.png)

**Staff được cấp quyền:** sales_return.view và sales_return.create cho phép xem/nhận hàng trả trong phạm vi hóa đơn được xem; đơn giao cần đã đối soát. Khi còn khoản phải hoàn, phiếu chờ Admin hoàn tiền. Staff không tự chi quỹ.

**Staff có quyền hoặc Admin (bước 4 chỉ Admin):**
1. Vào **Đơn hàng → Trả hàng bán → Kiểm tra hóa đơn gốc**, nhập HD và chọn nguồn. Đơn giao xử lý trong chi tiết Vận đơn.
2. Đối chiếu lượng còn trả, giá trị hàng, hàng thực tế còn bán được. Nhập lượng và lý do, xác nhận sau khi nhận hàng, chọn **Ghi nhận hàng trả**.
3. Kiểm mã TH, giảm nợ/nghĩa vụ hoàn. Nhận hàng chưa phải hoàn tiền.
4. Mở **Lịch sử thanh toán**, chọn phiếu thu nguồn, quỹ thực chi; chỉ ghi phiếu chi khi thực hoàn. Đơn giao hoàn theo nguồn thu trong Vận đơn, không hoàn phí giao thành tiền hàng.

**Kiểm tra:** không vượt lượng còn trả; hàng trả và hoàn tiền tách biệt, không lặp. Không dùng luồng Trả nhanh/Hoàn tiền độc lập chưa hỗ trợ.

![Màn nhận trả khi Staff được cấp quyền](anh/21-tra-hang-staff.png)
