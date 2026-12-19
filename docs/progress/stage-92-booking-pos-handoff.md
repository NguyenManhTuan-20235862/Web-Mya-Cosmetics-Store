# Chặng 92 · Chuyển Phiếu đặt sang hóa đơn thử

- POS thử cho Admin chuyển toàn bộ phiếu thủ công đang mở, bán tại quầy, thanh toán đủ tiền mặt, không giao hàng/cọc/COD. Với khách có hồ sơ, yêu cầu đối chiếu phiên bản phiếu và khách còn hoạt động. Không đổi giá snapshot.
- Lưu UUID và snapshot mã/tên khách vào hóa đơn trong giao dịch ghi kho, tiền mặt và cập nhật trạng thái phiếu; trả hàng dùng hóa đơn gốc để xác định khách. Không đối chiếu theo tên/số điện thoại. Phiếu có địa chỉ giao và đơn website bị chặn khỏi POS thử; không tự coi là bán tại quầy.
- Dữ liệu POS vẫn là local/thử. Không dùng làm lịch sử mua hàng hoặc công nợ thực tế. Cọc/hoàn cọc để mở theo chặng 91. Không nghiệm thu thay chủ cửa hàng và không deploy.

## Kiểm chứng local
- 19 ca PostgreSQL về Phiếu đặt, POS và quyền, gồm trùng điện thoại, giá snapshot, phiên bản cũ, gửi lặp, không xuất âm và thu hồi quyền.
- 3 ca Chromium qua API/PostgreSQL, gồm xác nhận tiền mặt cho khách cụ thể, bảo toàn snapshot và chặn phiếu giao.
- 62 unit tests, lint các tệp thay đổi, typecheck và build web/backend đạt.
