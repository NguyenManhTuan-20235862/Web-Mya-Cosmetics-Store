# Chặng 92 · Chuyển Phiếu đặt sang hóa đơn thử

**Chủ shop đã nghiệm thu chặng 87–92 ngày 20/12/2026 trên môi trường thử.** Chưa deploy hay chạy migration trên dữ liệu thật.

- [x] [87 · Khách hàng](stage-87-booking-customers.md), [88 · Danh sách](stage-88-booking-list.md), [89 · Sửa và xử lý phiếu](stage-89-booking-edit.md). [PR #19](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/19) đã merge tại `2cc0ade` sau khi [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50470294781).
- [x] [90 · Thiết lập và quyền](stage-90-order-settings.md), [91 · Rà điều kiện đặt cọc](stage-91-booking-deposit-readiness.md), 92 · Chuyển phiếu sang hóa đơn tại quầy trên bản thử. [PR #20](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/20) đã merge tại `665127c` sau khi [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50588024019).
- [ ] Còn Sổ quỹ, nhận và hoàn cọc, chuyển khoản, công nợ, COD, giao hàng và tích hợp Origin.

## Phạm vi POS thử

- POS thử cho Admin chuyển toàn bộ phiếu thủ công đang mở, bán tại quầy, thanh toán đủ tiền mặt, không giao hàng/cọc/COD. Với khách có hồ sơ, yêu cầu đối chiếu phiên bản phiếu và khách còn hoạt động. Không đổi giá snapshot.
- Lưu UUID và snapshot mã/tên khách vào hóa đơn trong giao dịch ghi kho, tiền mặt và cập nhật trạng thái phiếu; trả hàng dùng hóa đơn gốc để xác định khách. Không đối chiếu theo tên/số điện thoại. Phiếu có địa chỉ giao và đơn website bị chặn khỏi POS thử; không tự coi là bán tại quầy.
- Dữ liệu POS vẫn là local/thử. Không dùng làm lịch sử mua hàng hoặc công nợ thực tế. Cọc/hoàn cọc để mở theo chặng 91.

## Kiểm chứng local
- 28 ca tích hợp PostgreSQL về Phiếu đặt, POS, Khách hàng và quyền, gồm trùng điện thoại, giá snapshot, phiên bản cũ, gửi lặp, không xuất âm và thu hồi quyền.
- 9 ca giao diện Chromium và 3 ca E2E qua API/PostgreSQL, gồm xác nhận tiền mặt cho khách cụ thể, bảo toàn snapshot và chặn phiếu giao.
- 62 unit tests, lint các tệp thay đổi, typecheck và build web/backend đạt.
