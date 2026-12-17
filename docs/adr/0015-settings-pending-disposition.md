# ADR 0015 · Xử lý Pending trong 11 trang Thiết lập được bật

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-16 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

DEC-SCOPE-001 bật 11 trang Thiết lập:

- **9 trang ghi thật:** Hàng hóa, Người dùng, Cửa hàng, Tiền tệ, Đơn hàng, Giao hàng, Khách hàng, Mua hàng, Sổ quỹ.
- **2 trang bản tối thiểu:** Lịch sử thao tác, Mẫu in.

Hai trang Bảo mật và Khóa sổ hoãn, nên các mục SEC:P01–P10 và LOCK:P01–P07 không xét ở đây.

[pending-settings-review-v1.9](../../docs-spec/07-management/pending-settings-review-v1.9.md) liệt kê các mục Pending. Nhiều mục chỉ là "thiếu ảnh giao diện", trong khi một số mục khác là quyết định nghiệp vụ.

## Quyết định

### 1. Nguyên tắc

- **Mục chỉ thiếu ảnh giao diện** (triage N, ví dụ danh sách khi đã có dữ liệu, popup sửa/xóa, form chỉnh sửa): agent-fe tự thiết kế theo mẫu dùng chung của Mya, gồm danh sách, modal, hộp xác nhận và trạng thái rỗng/lỗi. Không chờ ảnh KiotViet. Hành vi phải theo các quyết định đã CONFIRMED của trang.
- **Mục nghiệp vụ:** xử lý theo bảng dưới. Mục nào ghi "Ẩn" thì không có trên UI và không có endpoint.

### 2. Bảng xử lý

| Trang | Mục | Xử lý |
|---|---|---|
| Hàng hóa | SGO-P01–P09 | Tự thiết kế (nguyên tắc 1) |
| | SGO-P10 Lô/HSD | Ẩn (ADR 0003) |
| | SGO-DEP-02 giá vốn, tồn âm | Theo ADR 0010 |
| Người dùng | USER:P01–P05 | Tự thiết kế |
| | USER:P06 chọn nhiều | Ẩn |
| | USER:P07 giới hạn ngày/giờ truy cập | Ẩn, sau go-live |
| | USER:P08, P10 quyền con, ma trận API | Theo ARC-03 (ADR 0004) |
| | USER:P09 bổ sung Admin | Một Admin là chủ shop (ADR 0004) |
| Cửa hàng | STORE:PENDING-01/02 | Tự thiết kế |
| | STORE:PENDING-03 logo trên mẫu in | Góc trên trái, cao tối đa 20 mm ở A4 và 12 mm ở K80 |
| | STORE:PENDING-04 in lại chứng từ cũ | Dùng **snapshot** thông tin cửa hàng lúc lập chứng từ |
| Tiền tệ | CURRENCY:PENDING-01/02 | VND, không có số thập phân; định dạng cố định `1.234.567`; trang chỉ đọc |
| | CURRENCY:PENDING-03 precision | Tiền `numeric(18,0)` VND; đơn giá/giá vốn `numeric(18,6)` (IMP2-D15, ADR 0010) |
| | CURRENCY:PENDING-04/05 | Theo ADR 0012 / ADR 0010 |
| Đơn hàng | ORD:P01, P09 giới hạn thời gian trả | **Không giới hạn ngày**; chỉ giới hạn theo lượng đã mua chưa trả |
| | ORD:P02 popup hoàn thành | Tự thiết kế |
| | ORD:P03 in báo giá | Ẩn |
| | ORD:P04–P08 Thu khác | Ẩn toàn bộ; phí giao hàng dùng dòng riêng (DEC-PAY-004) |
| Giao hàng | DEL:PENDING-01/02/05 chuyển hoàn | Xem mục 3 |
| | DEL:PENDING-03/04 tiền, phí chuyển hoàn | Theo ADR 0013 (COD chưa thu thì giảm; đã thu thì PC hoàn tay; phí hãng lập PC) |
| | DEL:PENDING-06 | Tự thiết kế |
| Khách hàng | CUS:P01–P04 công nợ | Màn bán **hiện số nợ hiện tại** khi chọn khách. Không có hạn mức, thời hạn nợ hay chặn bán |
| | CUS:P05 | Tự thiết kế; trường bắt buộc theo SCR-CUS-001 |
| Mua hàng | PUR:P01–P07 chi phí nhập | Ẩn (DEC-COST-005) |
| Sổ quỹ | CASH:P01–P07 | Tự thiết kế. Tài khoản đã có phát sinh thì không xóa được, chỉ ngừng hoạt động |
| | CASH:P08 thẻ | Không có phương thức Thẻ (DEC-PAY-001) |
| Lịch sử thao tác | AUDIT:P01–P05, P07 | Tự thiết kế |
| | AUDIT:P06 xuất Excel | Ẩn (DEC-SCOPE-001) |
| | AUDIT:P08 lưu trữ | **Lưu vĩnh viễn**, không có job xóa |
| | AUDIT:P09 mã sự kiện | ARC-03/BE-39 lập danh mục mã sự kiện theo các module được bật |
| Mẫu in | PRINT:P01–P10, P12 | Không có trình sửa mẫu (ADR 0012) |
| | PRINT:P11 tem | Hoãn (DEC-PACT-003) |

### 3. Chuyển hoàn thiếu, mất, hỏng

- Khi xác nhận "Đã chuyển hoàn", nhân viên nhập **lượng nhận về còn bán được** cho từng dòng, không vượt lượng đã xuất.
- Chỉ lượng này được nhập lại kho, theo giá vốn lúc xuất.
- **Lượng thiếu, mất hoặc hỏng:**
  - được ghi lý do vào vận đơn, không vào kho;
  - hiện trên vận đơn với nhãn "Chênh lệch chuyển hoàn".
- **Bồi thường từ hãng ship:** xử lý ngoài hệ thống. Nếu hãng trả tiền thì lập phiếu thu tay, tham chiếu vận đơn.

## Hệ quả

- Không còn mục Pending nào chặn 11 trang Thiết lập trong phạm vi go-live.
- Mỗi mục "Ẩn" phải có test xác nhận UI không hiện và API không tồn tại (HH42, PRD-AC-53).
