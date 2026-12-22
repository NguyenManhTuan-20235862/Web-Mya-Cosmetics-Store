# Chặng 116 · Nghiệm thu kỹ thuật Trả hàng bán

## Đã triển khai (chỉ môi trường thử)

| Chặng | Phạm vi đã triển khai |
| --- | --- |
| 111 | [Hợp đồng gốc và checklist](stage-111-sales-return-foundation.md). |
| 112 | Danh sách/chi tiết từ dữ liệu đã ghi nhận, tìm theo mã phiếu, hóa đơn, hàng, mã/tên khách snapshot; ngày Việt Nam, phân trang, lịch sử phiếu chi có thật. Không tìm theo điện thoại hoặc trả thông tin liên hệ. |
| 113 | Chọn hóa đơn POS nguồn và xem lượng còn trả theo từng dòng, sử dụng đơn vị, hệ số và giá đã lưu. Chặn hóa đơn không đối chiếu được nguồn. Chỉ hỗ trợ POS trực tiếp có snapshot và phép cộng các dòng khớp tổng nguyên gốc; phân bổ giảm giá không có dữ liệu thật thì không áp dụng. |
| 114 | Xác nhận hàng thực nhận còn bán được, nhập theo giá vốn của lần xuất gốc, ghi phiếu hoàn thành bất biến. Khóa nguồn và kiểm lượng lũy kế lại khi ghi; Inventory dùng cùng giới hạn theo movement gốc cho cả Trả hàng bán và Chuyển hoàn. Không nhập hàng chưa xuất, hàng hỏng hay không xác minh được giá vốn. |
| 115 | Cấn nợ còn lại của đúng hóa đơn, giữ nợ gốc và lưu khoản giảm theo phiếu trả; ghi nghĩa vụ hoàn khi nhận hàng và chỉ sinh PC khi xác nhận đã thực chi. Hoàn từng phần tiền mặt/chuyển khoản theo phiếu thu và quỹ gốc; chống vượt khoản thu, vượt nghĩa vụ và ghi lặp. Không khởi tạo thanh toán ngân hàng. |
| 116 | Kiểm quyền Admin và Origin ở API ghi, mất phiên, retry, rollback, tranh chấp nguồn kho, đối soát tồn–tiền–nợ. Ledger giữ liên kết phiếu trả trước khi thực chi; chỉ hiện một mã PC đại diện khi có đúng một phiếu chi. Sổ quỹ kiểm thêm các khoản hoàn link sai/hạch toán vượt giới hạn. |

## Ba trường hợp không thay thế nhau

1. **POS mới tại quầy:** đã kiểm trả một phần hóa đơn tiền mặt, giá vốn gốc, cùng request nhập một lần. Ca tiền kết hợp: hóa đơn 20.000đ thu 8.000đ tiền mặt + 2.000đ chuyển khoản, còn nợ 10.000đ. Trả đủ thì giảm đúng 10.000đ nợ hóa đơn đó, còn nghĩa vụ hoàn 10.000đ; các lần PC là 3.000đ tiền mặt, 2.000đ chuyển khoản, 5.000đ tiền mặt. Nhận hàng không lập PC.
2. **Chuyển hoàn trước thu COD:** giữ chặng 110, nhận hàng tốt đã xuất, không lập PC cho COD chưa thu. Kiểm tranh chấp trên cùng movement PICKUP qua Inventory: chỉ một luồng nhập được một đơn vị nguồn.
3. **Trả sau thu COD:** không mở hoàn tự động hoặc đảo batch COD trong cụm này. Không cho làm bằng luồng POS tại quầy; cần đặc tả tách khoản đã thu, phí hãng, khoản còn treo và chứng từ đối soát.

## Cổng phát hành

- Chỉ Admin với cấu hình thử cục bộ, PostgreSQL loopback *_test*. Chưa mở Staff, hóa đơn Origin/Phiếu đặt có cọc, hàng hỏng, luồng trả không hóa đơn, hủy phiếu đã ghi, phí/thuế, mẫu in, lịch sử hoặc công nợ khách hợp nhất, Dashboard/dự báo. Luồng tiền mặt cũ chặng 34 vẫn đọc được; thao tác ghi mới chỉ áp dụng POS trực tiếp có tender xác minh được. Không coi thiếu dữ liệu là 0.
- **RET-002 vẫn hoãn**: không phiếu nháp, sao chép hay quy trình đổi hàng. Số 0 của tiền đã hoàn chỉ được khẳng định với phiếu mới có bảng ghi nhận, hoặc phiếu đã xác minh giá trị bằng 0.
- Migration 058–059 tăng thêm cấu trúc, không sửa chứng từ cũ; không rollback khi đã có lịch sử tương ứng. Không chạy migration trên dữ liệu thật, không triển khai production, không merge.
- Nghiệm thu kỹ thuật không thay nghiệm thu chủ shop. Giữ trạng thái Schedule và phần trăm bao phủ đầy đủ của RET-001 mở với các phụ thuộc vẫn chưa bật.

## Kiểm chứng cục bộ

- 17/17 ca PostgreSQL/API trong `tests/integration/invoice-pos.test.ts`, gồm tranh chấp nguồn PICKUP, rollback kho/phiếu chi, chặn rollback migration có lịch sử và mất phiên.
- 62/62 unit test. Chromium: bán 2 đơn vị → nhận lại 1 → chưa có phiếu chi trước xác nhận → đúng 1 PC 30.000đ trên Sổ quỹ.
- Workflow CI có bước Chromium độc lập `run-sales-return-e2e.mjs`. Dùng cơ sở dữ liệu giả riêng; không khởi tạo môi trường vận hành thật.
