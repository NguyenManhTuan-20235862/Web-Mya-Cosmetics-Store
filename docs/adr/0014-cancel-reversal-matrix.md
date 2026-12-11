# ADR 0014 · Ma trận hủy và đảo chứng từ

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-23 trong lịch dự án), người quyết định: chủ dự án. Đóng cổng G05 ở mức đủ cho các màn nhóm A (DEC-SCOPE-003).

## Bối cảnh

Đã chốt từ trước:

- Phiếu tạm hủy được sau khi xác nhận, và giữ lịch sử (BR-IMP-18, BR-RET-58).
- Kiểm kho đã cân bằng thì cấm hủy; muốn sửa sai thì lập phiếu mới (BR-IC-074).
- Sau khi đã xuất kho, không hủy vận đơn trực tiếp mà phải chuyển hoàn (DEL-D52).
- Phiếu tiền không sửa số đã ghi (BR-CASH-014, DEC-PAY-005).

Còn để Pending các điểm sau:

- hủy phiếu nhập, trả hàng nhập, trả hàng bán đã hoàn thành;
- hủy hóa đơn, vận đơn;
- tiền đã thu khi hủy;
- quyền hủy.

## Quyết định

### 1. Ma trận

| Chứng từ | Trạng thái | Hủy? | Ai | Tác động khi hủy |
|---|---|---|---|---|
| Phiếu nhập | Phiếu tạm | Có | Người tạo hoặc Admin | Không có tác động kho, tiền |
| | Đã nhập hàng | **Không** | — | Sửa sai bằng Trả hàng nhập (hoặc Kiểm kho nếu chỉ sai số lượng) |
| Trả hàng nhập | Phiếu tạm | Có | Người tạo hoặc Admin | Không có |
| | Đã trả | **Không** | — | Sửa sai bằng phiếu nhập mới |
| Kiểm kho | Phiếu tạm | Có | Người tạo hoặc Admin | Không có |
| | Đã cân bằng | **Không** (BR-IC-074) | — | Lập phiếu kiểm mới |
| Phiếu đặt | Chưa có hóa đơn, không cọc | Có | Người tạo hoặc Admin | Không có (không giữ tồn) |
| | Có cọc | Có | Admin | Bắt buộc PC hoàn cọc, hoặc ghi lý do giữ cọc (DEC-PAY-002) |
| | Đã có hóa đơn còn hiệu lực | Chỉ hủy phần chưa xử lý | Admin | Phần đã lập hóa đơn không bị ảnh hưởng |
| Hóa đơn | Chưa xuất kho (giao hàng, trước Đã lấy hàng) | Có | Admin | Xem mục 2 |
| | Đã xuất kho (gồm mọi hóa đơn bán tại quầy) | **Không** | — | Dùng Trả hàng bán (RET-001) hoặc Chuyển hoàn |
| Vận đơn | Trước Đã lấy hàng | Chỉ hủy kèm hóa đơn | Admin | Hủy cùng hóa đơn |
| | Từ Đã lấy hàng | **Không** | — | Chuyển hoàn (DEL-D52) |
| Trả hàng bán | Đã trả | **Không** | — | Sửa sai bằng hóa đơn mới |
| Phiếu thu/chi lập tay | Đã ghi | Có | Admin | Bỏ phân bổ; công nợ khách/NCC khôi phục; quỹ đảo số |
| Phiếu thu/chi tự sinh | Đã ghi | **Chỉ qua chứng từ nguồn** | — | — |
| Chuyển quỹ | Đã ghi | Có | Admin | Hủy cả hai vế |

### 2. Hủy hóa đơn chưa xuất kho

- Vận đơn đi kèm chuyển sang Đã hủy.
- Nợ và COD dự kiến của hóa đơn bị xóa.
- **Tiền đã thu trực tiếp trên hóa đơn:** bắt buộc lập PC hoàn trong cùng thao tác.
- **Hóa đơn tạo từ phiếu đặt:**
  - Lượng của hóa đơn trở về "chưa xử lý" trên phiếu đặt.
  - Tiền cọc đã trừ vào hóa đơn quay về phiếu đặt, không hoàn.
  - Phiếu đặt mở lại, và Origin thấy đơn web trở về trạng thái đang xử lý.
  - Muốn dừng hẳn thì hủy tiếp phiếu đặt theo bảng trên.

### 3. Quy tắc chung

- **Ai được hủy:**
  - Staff chỉ hủy được chứng từ do mình tạo và chưa phát sinh kho, tiền hay công nợ.
  - Mọi lần hủy có tác động tồn, tiền hoặc công nợ chỉ Admin làm được. Không có quyền Hủy cấp riêng cho Staff.
- Mọi lần hủy bắt buộc nhập lý do và có hộp xác nhận nêu rõ tác động. Hệ thống ghi audit gồm người, thời điểm, lý do và snapshot trước/sau.
- Hủy không xóa bản ghi và giữ nguyên mã chứng từ (DEC-CODE-004).
- Chứng từ đã hủy:
  - không tính vào chỉ số tài chính và báo cáo;
  - vẫn hiện trong danh sách khi lọc "Đã hủy".
- Hủy và các phiếu đảo đi kèm chạy trong một giao dịch, có idempotency key.
- Ngày hiệu lực của lần hủy là lúc hủy. Không hồi tố. Khóa sổ đã hoãn (DEC-SCOPE-001), nên chưa có chặn theo kỳ.
- Không có hủy hàng loạt.

## Hệ quả

- Không cần logic tính lại giá vốn lùi, vì mọi sửa sai sau khi kho đã biến động đều đi qua chứng từ mới.
- Màn chi tiết chứng từ chỉ hiện nút Hủy khi trạng thái và quyền cho phép. API trả 409 hoặc 403 cho các trường hợp còn lại.
