# ADR 0012 · Mẫu xuất file và mẫu in mặc định

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-12 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

- Theo DEC-SCOPE-001, Mẫu in ở go-live chỉ là bản tối thiểu: mẫu mặc định cố định, chưa có trình sửa mẫu.
- SCR-SETTINGS-PRINT-001 cho phép khổ K58, K80, A5, A4 (câu 59–64) và giữ 9 loại mẫu cộng Phiếu kiểm kho. Logo, tên, địa chỉ và điện thoại lấy từ Thiết lập Cửa hàng (câu 51).
- FT-COMMON-003 đề xuất xuất XLSX/CSV toàn bộ kết quả lọc và chống formula injection. Định dạng chi tiết vẫn đang chờ mẫu (PRD-DEP-04).

## Quyết định

### 1. Mẫu in mặc định

| Chứng từ | Khổ |
|---|---|
| Hóa đơn, Trả hàng bán | K80 (máy in nhiệt) và A4 dọc; người in chọn khi in |
| Đặt hàng, Giao hàng (vận đơn), Nhập hàng, Trả hàng nhập, Kiểm kho, Phiếu thu, Phiếu chi | A4 dọc |

- Mẫu Đổi trả không làm vì RET-002 đã hoãn.
- In qua hộp thoại in của trình duyệt (câu 75), từ PDF do worker render, đọc từ snapshot chứng từ.
- **Đầu trang:** logo, tên, địa chỉ, điện thoại shop; tên và mã chứng từ, ngày giờ, người lập; khách hàng hoặc NCC (tên, điện thoại, địa chỉ nếu có).
- **Bảng dòng:** STT, tên hàng (kèm mã SP ở A4), đơn vị, số lượng, đơn giá, giảm giá, thành tiền.
- **Cuối trang:** tổng tiền hàng, giảm giá phiếu, tổng cộng, đã trả, còn phải trả; ghi chú; chữ ký ở A4.
- **Hóa đơn (cả K80 và A4)** in thêm:
  - Mã QR VietQR theo tài khoản ngân hàng mặc định trong Thiết lập, với số tiền bằng số còn phải trả và nội dung là mã hóa đơn. Hết nợ hoặc chưa cấu hình tài khoản thì không in QR.
  - Một câu cảm ơn.
- QR chỉ để khách chuyển khoản. Store không tự xác nhận thanh toán; nhân viên vẫn ghi nhận thanh toán thủ công (G03).

### 2. Xuất file

- Định dạng XLSX và CSV. Người dùng chọn loại xuất (nếu nơi đó có nhiều loại), sau đó chọn định dạng (BR-EXPORT-012).
- **XLSX:** một sheet; hàng tiêu đề cố định; số và tiền là kiểu số; ngày là kiểu ngày `dd/MM/yyyy HH:mm` theo giờ Việt Nam.
- **CSV:** UTF-8 có BOM, dấu phẩy; số không có dấu phân cách nghìn, ngày ISO `yyyy-MM-dd HH:mm`.
- Tên file: `<Loai>_<TongQuan|ChiTiet>_YYYYMMDD-HHmm.<xlsx|csv>`, không dấu.
- Xuất toàn bộ kết quả bộ lọc theo cột đang hiển thị. Cột tiền và giá vốn lọc theo quyền xem.
- Ô bắt đầu bằng `= + - @`, tab hoặc CR được thêm `'` (chống formula injection).
- **Tải ngay** trong request, tối đa **50.000 dòng**. Vượt mức này thì trả 422, kèm thông báo thu hẹp bộ lọc. Không có hàng đợi xuất nền.
- Mỗi lần xuất ghi audit: người xuất, nơi xuất, bộ lọc, số dòng.

## Hệ quả

- Common Export là một module dùng chung cho danh sách hàng hóa, thẻ kho, danh sách chứng từ và báo cáo. PDF báo cáo dùng Report Viewer.
- Mẫu in Hóa đơn K80 phải sẵn sàng cùng POS, nên việc Mẫu in trong lịch được đưa lên sớm hơn.
- Tài khoản ngân hàng mặc định (Thiết lập Thông tin cửa hàng/Sổ quỹ) là đầu vào của QR.
