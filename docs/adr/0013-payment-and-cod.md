# ADR 0013 · Thanh toán, cọc, COD và phí giao hàng

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-14 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

Đã chốt từ trước:

- Sổ quỹ có hai loại tài khoản là Tiền mặt và Ngân hàng, không có ví điện tử. Mỗi sự kiện tiền có ID duy nhất.
- Khách hàng có sổ công nợ ghi số có dấu.
- COD dự kiến là nghĩa vụ còn phải thu hộ, khác với số thực thu (INV2-D32, DEL-D65–67).
- Phí giao hàng tách khỏi giá trị hàng; phí thu hộ không tính vào doanh thu (DEL-D71/72).
- Store không tích hợp hãng giao hàng (INV2-D34).
- Origin không có thanh toán online (ADR 0005).

Cổng G03 (thanh toán) và G04 (COD) còn mở các điểm sau: phương thức, trả thiếu, cọc, xác nhận COD, phí, cutoff, chuyển hoàn.

## Quyết định

### 1. Thanh toán trên hóa đơn và POS

- **Phương thức:** **Tiền mặt** (vào quỹ tiền mặt) và **Chuyển khoản** (vào tài khoản ngân hàng được chọn, mặc định là tài khoản mặc định). Một hóa đơn được trả bằng một hoặc cả hai phương thức.
- **Trả thiếu:** phần còn lại thành **nợ của khách**. Hóa đơn có nợ bắt buộc gắn một khách cụ thể, không được dùng Khách lẻ.
- **Trả thừa tiền mặt:** hiện số tiền thối lại. Không ghi số dư có cho khách.
- **Phiếu thu:** mỗi lần thu sinh một phiếu thu PT gắn với hóa đơn, ghi trong cùng giao dịch lưu hóa đơn.
- **Khách trả nợ sau:** lập phiếu thu từ màn Khách hàng hoặc Sổ quỹ, rồi phân bổ vào các hóa đơn còn nợ. Mặc định phân bổ hóa đơn cũ trước và cho sửa tay.

### 2. Cọc và trả trước trên phiếu đặt

- Phiếu đặt ghi nhận được tiền trả trước, kể cả đơn web khách đã chuyển khoản trước. Mỗi lần trả trước sinh một PT gắn với phiếu đặt.
- **Khi tạo hóa đơn từ phiếu đặt:** số đã trả trước tự trừ vào hóa đơn. COD dự kiến bằng tổng hóa đơn trừ số đã trả trước.
- **Khi hủy phiếu đặt còn tiền cọc:** chỉ Admin được hủy, kèm lập phiếu chi PC hoàn cọc trong cùng thao tác. Nếu giữ cọc thì phải ghi lý do.

### 3. COD

- Shop tự giao hoặc gửi hãng ship. Mã vận đơn của hãng (nếu có) được nhập tay trên vận đơn.
- COD dự kiến được ghi là **nợ của khách** từ lúc hóa đơn ghi nhận.
- **Xác nhận thu COD:** khi tiền về, nhân viên chọn một hoặc nhiều vận đơn đã giao thành công, nhập số thực nhận của từng vận đơn và tài khoản nhận. Hệ thống sinh PT phân bổ vào hóa đơn.
- **Thực nhận ít hơn dự kiến:** phần thiếu vẫn là nợ của khách. Chỉ Admin được xóa nợ, và phải ghi lý do.
- **Chuyển hoàn khi chưa thu COD:** phần COD của lượng hoàn được giảm qua chứng từ chuyển hoàn/trả hàng, không cần xử lý tiền.
- **Chuyển hoàn khi đã thu COD:** Admin lập phiếu chi hoàn thủ công, tham chiếu vận đơn.

### 4. Phí giao hàng

- Hóa đơn giao hàng có dòng **Phí giao hàng thu khách**, có thể bằng 0 khi freeship. Phí này cộng vào số khách phải trả và vào COD, nhưng **không tính doanh thu bán hàng**.
- **Phí trả hãng ship** được ghi trên vận đơn.
  - Khi xác nhận thu COD, người dùng nhập "Phí hãng đã trừ". Hệ thống ghi đủ PT theo số thu hộ và tự sinh PC cho phần phí, nên số dư tài khoản khớp với tiền thực về.
  - Phí trả riêng (không trừ vào COD) thì lập PC thủ công, tham chiếu vận đơn.

### 5. Thời điểm và chống trùng

- Thời điểm của sự kiện tiền là lúc bấm xác nhận, theo giờ Việt Nam. Ngày báo cáo cắt theo 00:00.
- Mỗi yêu cầu ghi tiền có idempotency key. Gửi lại không sinh phiếu thứ hai.
- Phiếu thu/chi đã ghi không sửa số tiền. Nếu cần thì hủy kèm lý do (theo ma trận PM-23) và lập phiếu mới.

## Hệ quả

- Đóng G03 và G04 ở mức đủ cho các màn nhóm A (DEC-SCOPE-003). Các phần còn ngoài phạm vi go-live:
  - đối soát hãng tự động;
  - trang Dòng tiền;
  - thẻ ngân hàng;
  - số dư có của khách.
- Đơn web được ghép Khách lẻ do trùng SĐT (DEC-WEB-003) phải được nhân viên chọn khách cụ thể trước khi tạo hóa đơn có COD.
- Đơn web chuyển phí giao hàng sang phiếu đặt rồi sang hóa đơn. Phiếu đặt nhận trả trước khi đơn web đã được chuyển khoản.
