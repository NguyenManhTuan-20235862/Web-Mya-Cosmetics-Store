# Giao hàng, cập nhật vận đơn

![Chi tiết vận đơn trên tài khoản Admin](anh/04-giao-hang.png)

**Staff được cấp quyền:** có thể mở Vận đơn (shipment.view), lập đơn giao tại POS (shipment.create), cập nhật trạng thái và nhận chuyển hoàn (shipment.process). Chỉ xem đơn của mình hoặc được giao phụ trách; COD/hủy/phân công vẫn Admin. Đơn giao trực tiếp không giảm giá; thu trước cần invoice.payment.collect. Staff chưa có quyền bàn giao Admin, không mượn tài khoản.

**Staff có quyền hoặc Admin:**
1. Từ phiếu đặt mở, chọn **Lập hóa đơn giao hàng từ phiếu đặt** hoặc POS **Bán giao hàng**. Kiểm khách, người nhận, địa chỉ, phí, giá, tiền đã thực nhận.
2. Xác nhận lập hóa đơn và vận đơn Chờ xử lý một lần. Lưu mã VD/HD.
3. Vào **Đơn hàng → Vận đơn**, mở VD. Dùng **Hành động → Xác nhận cập nhật → Lưu trạng thái** theo thực tế; chỉ **Đã lấy hàng** sau bàn giao thật vì sẽ xuất kho.
4. Với giao thất bại/chuyển hoàn, dùng mốc trạng thái hợp lệ và lý do. Không nhập kho nếu chưa nhận lại hàng.

**Kiểm tra:** lịch sử/trạng thái và tồn đúng. Giao thành công chuyển [đối soát COD](09-doi-soat-cod.md).

![Vận đơn trong phạm vi Staff](anh/20-van-don-staff.png)
