# Nhập hàng (Admin; Staff có quyền tương ứng)

![Màn lập phiếu nhập](anh/08-nhap-hang.png)

1. Vào **Mua hàng → Nhập hàng**, bấm nút **Nhập hàng**. Chọn nhà cung cấp và kho.
2. Tìm SKU, nhập số lượng thực nhận, giá nhập và giảm giá đúng chứng từ. Kiểm tổng, ghi chú.
3. **Lưu tạm** nếu chưa kiểm xong (chưa cộng tồn). Khi nhận đủ chọn **Hoàn thành**, kiểm quỹ và số thực trả; phần chưa trả ghi nợ nhà cung cấp theo luồng.
4. Xác nhận một lần, đợi mã phiếu hoàn thành. Đối chiếu thẻ kho và công nợ/phiếu chi.

**Kiểm tra:** tồn tăng đúng hàng, nợ và quỹ đúng tiền trả; không sửa phiếu đã hoàn thành, dùng chứng từ hợp lệ.

## Danh sách Nhập hàng (chặng 168)

- Mặc định chọn **Phiếu tạm** và **Đã nhập hàng**. Có thể lọc nhiều trạng thái, người tạo hoặc người nhập; bỏ chọn cả nhóm để xem tất cả. Người đã nghỉ vẫn có thể chọn, có nhãn Ngừng hoạt động. Kết hợp với tìm kiếm và kỳ ngày; các nhóm lọc khác nhau cùng áp dụng.
- Trong **Cấu hình cột**, bật thêm Mã trả hàng nhập (chỉ phiếu đã trả, không gồm phiếu tạm hoặc đã hủy), Ngày cập nhật, Tổng số lượng, Tổng tiền hàng, Giảm giá, Tiền đã trả NCC. Các cột tiền chỉ có khi được cấp quyền. Tiền đã trả là số ghi nhận trên phiếu nhập; không phân bổ khoản thanh toán chung của NCC vào phiếu. Không có cột chiết khấu thanh toán theo phiếu vì chưa có nguồn số liệu đó.
- Mở chi tiết, tìm dòng hàng nếu cần. Dòng tổng số mặt hàng, số lượng và tiền là tổng toàn phiếu, không giảm theo số dòng đang tìm. Chọn phiếu qua các trang hoặc xuất toàn bộ kết quả lọc; khi mất mạng/chưa tải được danh sách, thử lại trước khi xuất.

## Trả hàng nhập

- Vào **Mua hàng → Trả hàng nhập**, chọn đúng phiếu nhập gốc và hàng còn được trả. Bộ lọc hỗ trợ nhiều trạng thái, người tạo/người trả; mặc định xem tất cả. Người đã nghỉ có nhãn riêng.
- Hai giá trên màn lập là giá nhập trước giảm và giá trả đã giảm; chỉ đọc, chỉ hiện với quyền xem tiền phù hợp. Không nhập giảm giá mới hay thêm SKU ngoài phiếu gốc.
- Có thể bật/tắt ảnh, sắp xếp theo mã, tên hoặc số lượng; cách hiển thị không đổi thứ tự ghi sổ và tiền/tồn. Đọc bản tính hoàn thành trước khi xác nhận. Khi sao chép phiếu trả cũ, điều chỉnh theo lượng còn trả hiện tại; không tự cắt số lượng.

## Nhà cung cấp

- Vào **Mua hàng → Nhà cung cấp**. Khi thêm/sửa, có thể chọn Tỉnh/Thành và Phường/Xã (không bắt buộc). Đổi tỉnh sẽ xóa phường không còn thuộc tỉnh. Địa chỉ cũ được giữ nguyên, không suy ra địa giới.
- Trong Cấu hình cột, người có quyền xem địa chỉ có thể bật Khu vực, Phường/Xã. Các cột tiền hiện có có thể bật/tắt và sắp xếp lại theo quyền; Người tạo chỉ có từ hồ sơ mới, hồ sơ cũ hiển thị “—”. Không có trạng thái ngừng giao dịch NCC.
- Mở từng hồ sơ, dùng các tab thông tin, lịch sử nhập/trả và nợ. Khi mất mạng, thử lại tab bị lỗi. Chọn hồ sơ trước khi xuất; file được lấy dữ liệu hiện tại từ máy chủ. Nếu lưu mà mất phản hồi, dùng Thử lại của chính yêu cầu cũ thay vì tạo mới.


## Trả nhập — thành tiền dự kiến (chặng 169)

Khi vào phiếu trả nhập, chọn dòng và nhập lượng để máy chủ xem trước **Thành tiền** từng dòng và **Tổng thành tiền dự kiến** trước khi lưu tạm. Đợi số mới tải; nếu lỗi/thiếu quyền không dùng số cũ, thử lại hoặc nhờ Admin. Giá trị sử dụng cùng quy tắc làm tròn dồn của máy chủ, không phát sinh phiếu, nợ hoặc tồn ở bước xem trước. Khi hoàn thành vẫn kiểm lượng còn trả và tồn thực tế.
