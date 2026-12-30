# Kiểm kho (Staff có quyền lập phiếu; Admin cân bằng)

![Màn lập phiếu kiểm kho của Admin](anh/06-kiem-kho.png)

1. Vào **Hàng hóa → Kiểm kho**, bấm nút **Kiểm kho**. Tìm SKU, thêm đúng mã/đơn vị.
2. Đếm thực tế, điền lượng, ghi chú chênh lệch, **Lưu tạm** (chưa đổi tồn). Staff báo Admin nếu không có quyền.
3. Admin mở phiếu, kiểm từng dòng. Chọn **Cân bằng kho** (hoặc **Hoàn thành** ngay khi đang lập phiếu), đọc bản tính chênh lệch/giá vốn trước; chỉ **Xác nhận cân bằng** khi số đếm đúng.
4. Nếu dữ liệu đổi trong lúc đếm, tải lại/tính lại trước khi chốt.

**Kiểm tra:** trạng thái **Đã cân bằng kho**, thẻ kho khớp; phiếu đã cân bằng không sửa/hủy. Không chỉnh tồn trực tiếp ở Hàng hóa.

## Danh sách và phiếu tạm (chặng 168)

- Trong **Bộ lọc**, chọn một hoặc nhiều trạng thái và người tạo. Một nhóm khớp bất kỳ lựa chọn nào; các nhóm khác nhau đều phải khớp. Bỏ hết lựa chọn để không lọc nhóm đó. Người đã nghỉ có nhãn Ngừng hoạt động.
- Chọn kỳ nhanh **Hôm nay**, **Hôm qua**, **7 ngày qua**, **Tháng này**, **Tháng trước**, hoặc nhập khoảng ngày tùy chỉnh. Bấm sao đầu cột (hoặc checkbox sao trong Bộ lọc ở màn nhỏ) để chỉ xem phiếu đánh dấu của mình; bỏ sao thì phiếu biến mất khỏi kết quả đang lọc.
- Tích các phiếu cần xuất ở nhiều trang; số đã chọn là tổng trên tất cả trang. Đổi bộ lọc sẽ bỏ chọn. Xuất theo phạm vi đang chọn/đang lọc. Có thể ẩn Mã phiếu nhưng phải giữ ít nhất một cột; bấm cột đầu tiên hiện để mở chi tiết.
- Khi lập phiếu, có thể lọc nhóm hàng (gồm nhóm con). Kết quả hiện 30 SKU mỗi lượt, bấm **Xem thêm** để xem tiếp. Giá bán hiện tại chỉ hiện nếu được phép xem. Khung **Kiểm gần đây** chỉ ghi nhớ các SKU vừa nhập số trong phiếu đang mở và có thể thu gọn.
- Giá trị lệch tạm tính chỉ dành cho Admin. Nếu chưa có giá vốn, đọc cảnh báo thay vì coi là 0. Dòng ghi **Tồn hoặc đơn vị đã thay đổi, cần đối chiếu lại** nghĩa là kho đã biến động sau khi lưu phiếu: sửa phiếu tạm, tìm lại SKU để lấy tồn mới rồi đếm lại. Giá tạm tính không ghi tồn/giá vốn; chỉ cân bằng kho đã xác nhận mới ghi sổ. Lưu hoặc quay về danh sách giữ bộ lọc và trang đang dùng; nếu trang trống thì về trang cuối hợp lệ.
