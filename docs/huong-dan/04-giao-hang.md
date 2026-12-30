# Giao hàng, cập nhật vận đơn

![Chi tiết vận đơn trên tài khoản Admin](anh/04-giao-hang.png)

**Staff được cấp quyền** (nhóm **Giao hàng và trả hàng**): **Xem vận đơn của mình hoặc phụ trách** để mở màn Vận đơn; **Lập hóa đơn giao hàng** để lập đơn giao ở Bán hàng hoặc từ phiếu đặt đang mở; **Xử lý vận đơn và nhận chuyển hoàn** để cập nhật trạng thái. COD, hủy đơn và phân công vẫn do Admin. Đơn giao lập trực tiếp không giảm giá, đơn từ phiếu đặt giữ mức giảm đã chốt. Nhận tiền trước cần thêm quyền **Thu tiền tại quầy**. Chưa có quyền thì chuyển Admin, không mượn tài khoản.

**Staff có quyền hoặc Admin:**
1. Từ phiếu đặt mở, chọn **Xử lý đơn hàng → Bán giao hàng**, hoặc ở màn Bán hàng chọn **Bán giao hàng**. Chọn khách thì người nhận, điện thoại và địa chỉ lấy từ địa chỉ mặc định đã lưu; phiếu đặt đã chọn địa chỉ thì lấy đúng địa chỉ trên phiếu. Sửa ở đây chỉ đổi đơn này. Kiểm khách, người nhận, địa chỉ, phí, giá, tiền đã thực nhận.
2. Xác nhận lập hóa đơn và vận đơn Chờ xử lý một lần. Lưu mã VD/HD.
3. Vào **Đơn hàng → Vận đơn**, mở VD. Bấm **Cập nhật trạng thái**, chọn trạng thái, tích **Xác nhận cập nhật** rồi **Lưu trạng thái** theo thực tế; chỉ **Đã lấy hàng** sau bàn giao thật vì sẽ xuất kho.
4. Với giao thất bại/chuyển hoàn, dùng mốc trạng thái hợp lệ và lý do. Không nhập kho nếu chưa nhận lại hàng.

**Kiểm tra:** lịch sử/trạng thái và tồn đúng. Giao thành công chuyển [đối soát COD](09-doi-soat-cod.md).

![Vận đơn trong phạm vi Staff](anh/20-van-don-staff.png)


## Chặng 169

- Vận đơn mặc định ngày tạo tháng này, 8 cột (thêm Người bán, Người giao); cấu hình riêng đã lưu không bị ghi đè. Xóa bộ lọc để xem toàn kỳ. Mở từ Thẻ kho, báo cáo hoặc hóa đơn theo ID/mã giữ đúng liên kết kể cả chứng từ cũ.
- Chi tiết mã, thời gian tạo và người tạo chỉ đọc; nếu có quyền, mở đúng khách/hóa đơn/hàng bằng nguồn ID. Hóa đơn giao có khối Giao hàng và Lịch sử thu gọn. Không sửa giá/dòng/tiền ở chi tiết; COD và hoàn tiền vẫn Admin theo luồng riêng.

## Chặng 170

- Vào Quản lý giao hàng: mặc định 7 ngày gồm hôm nay; chọn Hôm nay, Hôm qua, 7 ngày, Tháng này, Tháng trước hoặc Tùy chọn. Bấm dòng **Cập nhật lúc** để lấy số mới. Lỗi tải lại giữ số và giờ cập nhật trước; nhấn thử lại. Kỳ không giới hạn ba cảnh báo tồn đọng: bấm thẻ cảnh báo mở đúng tập vận đơn, kể cả đơn tháng trước.
- Từ Vận đơn, tìm nâng cao theo tên khách hoặc mã hóa đơn; nhập cả hai thì phải khớp cả hai. Không cần dấu; vẫn chỉ thấy phạm vi đã được cấp.
- Lịch sử đọc người thực hiện, giờ, trạng thái trước/sau và lý do. Không dùng số COD dự kiến thay thực thu; khi chưa có nguồn thực thu, hiện Chưa có dữ liệu.
