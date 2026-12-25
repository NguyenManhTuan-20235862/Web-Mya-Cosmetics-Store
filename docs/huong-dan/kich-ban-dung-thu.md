# Kịch bản dùng thử chặng 165

**Chỉ dữ liệu mẫu. Không nhập thông tin khách thật, không thanh toán thật.** Dùng môi trường thử riêng; các chứng từ sinh cùng ngày vì không được lùi ngày (DEC-PND-001). Đăng nhập bằng tài khoản mẫu do Admin cấp, không chia sẻ mật khẩu.

| Tài khoản | Phạm vi thử |
|---|---|
| trial-staff | POS tại quầy, phiếu đặt, thêm khách |
| trial-delivery | Quyền như Nhân viên bán quầy, thêm giao hàng và nhận trả |
| trial-admin | COD, hoàn tiền, bán thiếu, công nợ, nhập hàng, kiểm kho, sổ quỹ, báo cáo |

Mỗi việc ghi nhận kết quả theo thao tác thật; không dùng số liệu cố định vì các bước trước thay đổi tồn/quỹ. Ghi mã chứng từ để đối chiếu.

## 01. Bán tại quầy (Staff)
1. Mở Bán hàng, tìm TRIAL-001 hoặc SKU còn tồn.
2. Chọn một hộp, nhập đúng tiền khách đưa và xác nhận.
3. Ghi nhận hóa đơn; xem mã HD và tồn giảm 1.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 02. Thêm khách nhanh (Staff)
1. Trong giỏ đang lập, tìm tên mẫu chưa có.
2. Bấm Thêm khách, nhập tên và số điện thoại mẫu, lưu.
3. Kiểm tra khách đã chọn, hàng/giá/tab vẫn còn. Thử số trùng, chọn hồ sơ đã có nếu đúng khách.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 03. Đặt hàng (Staff)
1. Đơn hàng → Phiếu đặt → Lập phiếu đặt.
2. Chọn khách hoặc thêm nhanh, chọn hàng; nhập ghi chú và giảm giá (nếu cần).
3. Lưu phiếu tạm, mở phiếu. Kho và quỹ chưa đổi.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 04. Giao hàng (Staff giao nhận)
1. POS → Bán giao hàng, chọn SKU và khách mẫu.
2. Nhập người nhận, điện thoại mẫu và địa chỉ mẫu; phí giao rõ ràng; chọn COD.
3. Lập hóa đơn giao, ghi mã vận đơn; chuyển trạng thái theo thứ tự lấy hàng, vận chuyển, giao thành công.
4. Kiểm tồn chỉ giảm khi đã lấy hàng. Staff quầy không thấy menu vận đơn nếu chưa cấp quyền.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 05. Xác nhận COD (Admin)
1. Mở Xác nhận COD, chọn vận đơn đã giao của bước 04.
2. Đối chiếu số hãng nộp và phí hãng, chọn quỹ mẫu.
3. Xác nhận; kiểm tiền thực nhận và phí ghi riêng, không yêu cầu khách trả lại.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 06. Nhận hàng trả (Staff giao nhận)
1. Mở vận đơn đã đối soát hoặc hóa đơn gốc thuộc phạm vi mình xem.
2. Chọn lượng hàng thực tế trả còn bán được; nhập lý do.
3. Ghi nhận, kiểm tồn tăng một lần và trạng thái chờ Admin hoàn tiền. Không tự chi quỹ.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 07. Hoàn tiền (Admin)
1. Lọc phiếu trả chờ hoàn, mở chứng từ gốc.
2. Chọn khoản thu nguồn, quỹ và số tiền thực chi đúng mức.
3. Ghi nhận hoàn tiền; đối chiếu mã phiếu chi và số còn phải hoàn.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 08. Thu nợ (Admin)
1. Mở Khách mẫu A và công nợ.
2. Đối chiếu số dư ghi nhận, chọn hóa đơn bán thiếu.
3. Nhập tiền thu và lý do, chọn Quỹ mẫu, bấm Xác nhận rồi đồng ý hộp “Xác nhận ghi công nợ?”. Chờ thông báo đã thu nợ và kiểm nợ POS giảm đúng số tiền.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 09. Nhập hàng (Admin)
1. Mua hàng → Nhập hàng, chọn NCC mẫu và hàng.
2. Nhập số lượng và đơn giá nhập, hoàn thành.
3. Đối chiếu tồn tăng đúng số lượng và nợ NCC nếu chưa thanh toán.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 10. Kiểm kho (Admin)
1. Mở Kiểm kho, lập phiếu và chọn SKU mẫu.
2. Nhập số thực tế, xem chênh lệch và giá trị.
3. Xác nhận cân bằng; đối chiếu tồn mới và thẻ kho.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 11. Chốt quỹ (Admin)
1. Mở Sổ quỹ, lọc ngày thử và tài khoản.
2. Đối chiếu các phiếu thu/chi phát sinh của các việc trước.
3. Kiểm số dư cuối = đầu + thu − chi; không chỉnh chứng từ đã ghi.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____

## 12. Xem báo cáo (Admin)
1. Mở Báo cáo Cuối ngày, chọn ngày thử.
2. Kiểm từng nội dung Bán hàng, Hàng hóa, Thu chi. Doanh thu Bán hàng là theo ngày ghi nhận hóa đơn; cột Đã thu là tiền hàng phân bổ tới lúc lập báo cáo.
3. Mở Tổng quan để so tiền hàng thực thu sau hoàn tiền, cả thu nợ hóa đơn cũ. Phí giao không phải doanh thu; phí hãng là khoản chi riêng. Báo cáo Thu chi phải khớp sổ quỹ trong kỳ.
- Đạt/Chưa đạt: ____ · Vướng ở đâu: ____ · Góp ý: ____
