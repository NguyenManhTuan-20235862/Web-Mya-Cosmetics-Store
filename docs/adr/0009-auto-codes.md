# ADR 0009 · Mã tự sinh cho hàng hóa, chứng từ và đối tượng

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-07 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

Một số quy tắc đã chốt từ trước:

- SCR-SET-ORDER-001 câu 65–78:
  - Mã tăng dần, mỗi loại có bộ đếm riêng.
  - HD000001, DH000001, TH000001.
  - Không reset theo tháng/năm; không giới hạn ở đúng 6 chữ số.
  - Không dùng lại mã đã hủy; không trùng khi tạo đồng thời.
- BR-IC-002: Kiểm kho dùng tiền tố KK.
- Các màn Nhập hàng, Trả hàng nhập, Nhà cung cấp, Vận đơn: mã tự sinh, duy nhất, bất biến.
- Mã SKU duy nhất toàn shop và sửa được nếu không trùng.

Còn mở các điểm sau:

- định dạng mã SKU tự sinh (HH22);
- tiền tố của các loại chứng từ còn lại;
- số bắt đầu tại ngày cutover;
- có cho nhảy số hay không.

Code hiện tại sinh `'PN' || nextval(...)`, tức PN1, PN2: không đệm số 0 và có thể nhảy số.

## Quyết định

### 1. Định dạng

Mọi mã có dạng **tiền tố + số thứ tự đệm 0 đủ 6 chữ số**. Khi vượt 999999, mã tự dài thêm (PN1000000).

| Đối tượng | Tiền tố | Ví dụ |
|---|---|---|
| Hàng hóa (SKU) | SP | SP042852 |
| Phiếu nhập hàng | PN | PN000226 |
| Phiếu trả hàng nhập | THN | THN000001 |
| Phiếu kiểm kho | KK | KK000001 |
| Phiếu đặt hàng | DH | DH000001 |
| Hóa đơn | HD | HD000048 |
| Phiếu trả hàng bán | TH | TH000001 |
| Vận đơn | VD | VD000001 |
| Phiếu thu | PT | PT000001 |
| Phiếu chi | PC | PC000001 |
| Khách hàng | KH | KH000001 |
| Nhà cung cấp | NCC | NCC000001 |
| Nhân viên | NV | NV000001 |

Phiếu thu/chi tự sinh từ hóa đơn hay phiếu nhập cũng dùng PT/PC chung một bộ đếm và liên kết chứng từ nguồn qua trường riêng. Không dùng dạng TTHD/TTPN.

### 2. Mã SKU

- **Người dùng để trống ô Mã hàng:** hệ thống sinh SP + số kế tiếp.
- **Người dùng tự nhập mã:** mã phải khớp quy tắc ký tự hiện có (`^[A-Z0-9][A-Z0-9._-]{0,63}$`) và không trùng.
- **Mã nhập tay rơi vào dải SP:** khi sinh mã, hệ thống bỏ qua số đã có người dùng và lấy số trống kế tiếp.
- **Tạo nhiều biến thể cùng lúc:** mỗi SKU nhận một số liên tiếp trong cùng giao dịch lưu.

### 3. Số bắt đầu tại cutover

Bộ đếm nối tiếp số cuối của KiotViet:

- Với SP: bộ đếm lấy số SP lớn nhất trong danh mục đã chuyển.
- Với chứng từ và đối tượng: PM nhập số cuối của từng loại trên KiotViet vào bước cutover.
- Loại nào chưa có trên KiotViet thì bắt đầu từ 1.

### 4. Không nhảy số

- Store dùng bảng bộ đếm (`document_counters`: loại, số cuối), lấy số bằng `UPDATE … RETURNING` trong **cùng giao dịch** lưu chứng từ. Không dùng `sequence` của PostgreSQL.
- Lưu thất bại thì rollback, và số đó không bị dùng.
- Chứng từ đã lưu rồi bị hủy vẫn giữ mã, không dùng lại.
- Mã được sinh khi lưu lần đầu. Phiếu tạm cũng có mã. Mở form chưa lưu thì chưa có mã (IMP2-D03).

## Hệ quả

- Lưu đồng thời cùng một loại phải chờ khóa dòng bộ đếm. Với quy mô một shop, độ trễ này không đáng kể.
- Bộ đếm chỉ đổi qua hàm sinh mã dùng chung và bước cutover. Thiết lập Đơn hàng hiển thị quy tắc ở chế độ chỉ đọc (câu 78).
- Phải sửa cách sinh mã phiếu nhập hiện tại. Phiếu PN1, PN2… trong DB local là dữ liệu thử, không cần đổi mã.
- Mã đơn web của Origin chỉ là tham chiếu (DEC-WEB-002), không dùng các tiền tố trên.
