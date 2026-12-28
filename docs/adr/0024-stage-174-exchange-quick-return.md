# ADR 0024 — Chặng 174: Đổi hàng và Trả nhanh

**Trạng thái:** Quyết định chủ dự án ngày 28/12/2026, theo ke-hoach-chang-173-175 (chặng 174). Chưa nghiệm thu.

## DEC-174-001 — Đổi hàng

Mở ORD-RET-002 trong phạm vi trao đổi tại quầy; thay phần hoãn tương ứng của ADR 0006 và ADR 0017. Một phiếu trả từ đúng một hóa đơn nguồn và một hóa đơn bán mới liên kết, giữ khách của nguồn, ghi cùng transaction, lỗi bất kỳ vế nào rollback toàn bộ. Không đổi giá trị lịch sử nguồn. Giá trị trả dùng giá ròng nguồn và phân bổ lũy kế; cấn nợ còn lại của chính hóa đơn nguồn trước. Sau cấn nợ, phần còn lại bù tiền hàng mới, không tạo phiếu thu/chi cho phần bù. Nếu thiếu, khách thanh toán đủ phần chênh với một phiếu thu; nếu dư, Admin xác nhận hoàn thực tế bằng một phiếu chi; chưa chi thì giữ nghĩa vụ chờ Admin. Không bán thiếu ở giao dịch đổi, hàng mới bán tại quầy, không vượt tồn. Nguồn giao hàng phải đối soát COD xong mới đổi. Staff được nhận trả theo phạm vi hiện có, không thêm quyền hoàn tiền. Hàng hỏng không vào tồn bán được.

| Hóa đơn nguồn | Đã trả | Nợ | Giá trị trả | Hàng mới | Kết quả |
|---:|---:|---:|---:|---:|---|
| 500.000 | 350.000 | 150.000 | 300.000 | 200.000 | Nợ gốc = 0, bù 150.000, thực thu 50.000 |
| 500.000 | 500.000 | 0 | 300.000 | 200.000 | Bù 200.000, thực chi 100.000 |
| 500.000 | 500.000 | 0 | 300.000 | 300.000 | Bù 300.000, không thu/chi |
| 500.000 | 0 | 500.000 | 300.000 | 200.000 | Nợ gốc 200.000, thực thu 200.000 |

Giữ idempotency theo requestId và khóa nguồn trước khi kiểm lượng còn được trả; không tăng/giảm tồn ròng thay cho hai loại chứng từ độc lập. Doanh thu không tính trùng khoản bù, quỹ chỉ thay đổi theo tiền thật ghi nhận. Bản in phản ánh đúng hai chứng từ và đối chiếu; in không phát sinh nghiệp vụ.

## DEC-174-002 — Trả nhanh

Thay phần Trả nhanh của DEC-PND-007: chỉ Admin, không có hóa đơn nguồn, không kèm đổi; nhập giá hoàn và lý do bắt buộc, trả tiền mặt hoặc chuyển khoản, không tự cấn nợ khách. Hàng đủ điều kiện nhập vào tồn theo giá vốn hiện tại, không dùng giá hoàn làm giá vốn. Hàng hỏng không tăng tồn bán được. Lưu dấu vết người thao tác, thời gian, số lượng, giá hoàn, nguồn quỹ, giao dịch và kiểm soát lặp. Giữ các phần chưa chốt khác của DEC-PND-007, không mở thuế/phí, giao hàng mới, triển khai thực tế hoặc sửa/hủy chứng từ đã ghi.

## DEC-174-003 — Quy tắc bổ sung chủ dự án xác nhận 28/12/2026

Hóa đơn mới sinh từ đổi hàng được trả hoặc đổi tiếp; khoản bù mang theo nguồn thực thu gốc đã xác minh, không sinh phiếu thu giả và không được hoàn/chi hai lần từ cùng phần tiền. Hàng hỏng vẫn ghi nhận giá trị tài chính trả hàng với lý do bắt buộc; không tăng tồn bán được, không đảo giá vốn lịch sử.
