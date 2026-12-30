# Lỗi: hết tồn

![Vị trí xem tồn trên POS](anh/02-ban-tai-quay.png)

- Kiểm kho, SKU, đơn vị và lượng trong giỏ. Tồn có thể đổi do máy khác bán trước.
- Bỏ/giảm dòng vượt tồn; đối chiếu tồn thực tế. Staff báo Admin nếu lệch để kiểm kho/nhập hàng đúng quy trình.
- Không ghi âm kho hoặc đổi SKU bán cho qua. Có thể lập/sửa phiếu đặt khi khách chờ hàng (không xuất kho, không giữ hàng). Phiếu đặt hiển thị tồn thực tế và cảnh báo Đặt vượt tồn nếu lượng đặt quy ra đơn vị cơ bản vượt tồn, nhưng vẫn cho lưu. Không trừ nhu cầu của khách khác vào tồn đang hiển thị.
- Nếu đã bấm ghi HD rồi mất phản hồi, dùng kiểm tra giao dịch, không tạo lần hai.

Ảnh minh họa vị trí xem tồn, không giả lập thông báo lỗi.

## Đối chiếu thẻ kho (chặng 168)

Trong Hàng hóa, bấm đúng SKU, chọn tab **Thẻ kho**. Dòng “Lấy hàng giao” và “Chuyển hoàn” hiển thị mã vận đơn khi tài khoản được quyền xem đúng vận đơn. Bấm mã để mở chứng từ giao hàng; bản xuất Thẻ kho cũng dùng mã đó. Nếu thiếu quyền hoặc chứng từ không thuộc phạm vi xem, cột chứng từ là “—”, không tìm cách suy mã từ dữ liệu khác. Khi đối chiếu, kiểm số lượng thay đổi, tồn trước/sau và cùng mã vận đơn trước khi báo Admin.
