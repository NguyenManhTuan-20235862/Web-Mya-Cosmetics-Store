# ADR 0021 · Chốt nghiệp vụ chặng 152–153

**Trạng thái** · Đã chốt ngày 23/12/2026, người quyết định: chủ dự án (kế hoạch chặng 152–153).

## Quyết định

| Mã | Phạm vi | Quyết định |
|---|---|---|
| DEC-152-001 | Giảm giá phiếu đặt và POS | Staff có quyền tạo/sửa phiếu đặt được nhập giảm giá dòng/toàn phiếu. Khi chuyển phiếu đặt, Admin nhìn thấy mức giảm đã chốt. Bán tại quầy: chỉ Admin được giảm giá; kiểm quyền tại API, không chỉ ẩn form. Giữ công thức và phân bổ của DEC-PND-005. |
| DEC-152-002 | Hãng nộp thiếu COD | Admin ghi nhận phần thiếu là nợ của hãng, bắt buộc có lý do và audit, không coi khoản thiếu là tiền thực thu và không yêu cầu khách trả lại. Sau khi ghi nhận, đơn đã giao được nhận trả hàng. Hãng nộp bù sau làm giảm nợ hãng và ghi đúng tiền thực nhận một lần. Khách đã trả tiền cho hãng nên shop được hoàn đủ từ quỹ Admin chọn mà không chờ hãng nộp; nợ hãng giữ nguyên. Chứng từ in cho khách không hiện nợ hãng. |
| DEC-152-003 | Ngân hàng | Danh mục ngân hàng dùng danh sách đang hỗ trợ VietQR tại `apps/server/src/modules/documents/vietqr.ts` làm nguồn duy nhất; không duy trì danh sách cố định trùng lặp nơi khác. Dữ liệu lịch sử không tự sửa hay suy đoán mã ngân hàng. |
| DEC-153-001 | Người bán | Staff được chọn người bán khi lập phiếu đặt/hóa đơn, mặc định là người lập; sau đó chỉ Admin sửa và có audit. Giữ ID và tên snapshot, chuyển phiếu đặt sang hóa đơn giữ người bán, trả hàng quy về người bán chứng từ gốc; chứng từ cũ chưa có dữ liệu hiển thị “Chưa ghi nhận”, không tự suy đoán. Lọc theo ID kể cả nhân viên đã nghỉ hoặc trùng tên. |

## Quan hệ với quyết định trước

- DEC-152-002 thay phần xử lý **hãng nộp thiếu COD** trong [ADR 0013, mục 3](0013-payment-and-cod.md). COD dự kiến, tiền thực nhận, phí hãng và nợ hãng là các số riêng; không tạo PT cho khoản chưa nhận, không đổi lịch sử khách hàng đã xác nhận. Khoản chưa thu được xác nhận thiếu phải có chứng từ/audit; ghi lại idempotent trong cùng giao dịch, thu bù không vượt nợ còn lại. Các quy tắc tiền thực nhận, phí, hủy và chuyển hoàn còn lại không đổi.
- DEC-152-001 bổ sung phạm vi quyền cho DEC-PND-005; DEC-153-001 làm rõ người bán trong DEC-PND-006 của [ADR 0018](0018-pending-resolution.md). Không thêm quyền Sổ quỹ Staff, không nới các quyền ngoài quyết định.
- DEC-153-001 được thực hiện ở chặng 153, không coi ADR là bằng chứng triển khai ở 152.
- DATA-01 thật, tích hợp website, máy in thật, RET-002 và bật production vẫn nằm ngoài đợt 152–153.
