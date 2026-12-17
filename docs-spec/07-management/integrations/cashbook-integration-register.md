# Hợp đồng tích hợp và các điểm mở — Sổ quỹ v1.0

Nguyên tắc CONFIRMED: một sự kiện tiền thật một voucher; ledger công nợ, cash, doanh thu và kho khác nhau; cập nhật nguyên tử trong phạm vi sự kiện. Không mở các thao tác nguồn đang bị gate. Không áp dụng sang website storefront.

| Nguồn | Sự kiện Sổ quỹ đã chốt | Không làm / còn mở |
|---|---|---|
| [Hóa đơn](../../04-business-rules/invoice-create-rules.md) | Thu thật toàn bộ/từng phần; không thu khi ghi nợ toàn bộ | Phân bổ nhiều phương thức, thẻ, tiền thừa và ship chi tiết; không khôi phục tab UI đã loại |
| [Đặt hàng](../../04-business-rules/booking-rules.md) | Cọc thật ghi thu một lần; chuyển hóa đơn chỉ phân bổ; hoàn cọc thật mới ghi chi | Hủy đơn đã cọc, dư cọc, partial conversion và cutoff còn mở; không đổi kho |
| [Trả hàng](../../04-business-rules/sales-return-rules.md) | Chỉ chi hoàn thực tế, cấn nợ nguồn không tiền | RET-002 vẫn Draft v0.2; hàng đổi, thuế/phí, refund riêng và hủy hoàn thành chưa mở |
| [Nhập hàng](../../04-business-rules/purchase-receipt-create-rules.md) | Chỉ chi phần thực trả | Công thức nguồn, hủy và ngoại lệ negative quỹ không tự thay |
| [Trả hàng nhập](../../04-business-rules/purchase-return-rules.md) | Chỉ thu khi NCC trả tiền thật; cấn nợ không sinh thu | Giữ gate nợ âm/receivable, hoàn chưa đủ và reversal |
| [Khách hàng](../../04-business-rules/customer-rules.md) | FIFO/manual, chưa phân bổ, cap; điều chỉnh không tiền không phiếu | Không nhóm, chiết khấu thanh toán, QR khách; khách lẻ không nợ vô danh |
| [Nhà cung cấp](../../04-business-rules/supplier-rules.md) | Thanh toán thật ghi chi, thu hoàn thật ghi thu; chung nguồn Sổ quỹ | Không xóa chiết khấu NCC chỉ vì khách đã bỏ; hợp đồng riêng cap/đảo vẫn Pending |
| [Vận đơn](../../04-business-rules/shipment-rules.md), [DEL](../../04-business-rules/delivery-rules.md) | Q07: cùng handler từ Hóa đơn/Vận đơn; chỉ thực nhận vào quỹ, thu từng phần | Custody, chi tiết đối soát nội bộ, phân bổ ship; không tích hợp đối tác hoặc tạo Dòng tiền DEL |
| [Dashboard](../../04-business-rules/revenue-rules.md) | Doanh thu cash-based đủ điều kiện, cọc khi phân bổ hóa đơn, loại phí ship thu hộ, không đếm trùng | Cutoff cọc qua kỳ, tiền thu chưa phân bổ và refund fee cần hợp đồng nghiệm thu |
| [Nhân viên](../../04-business-rules/employee-rules.md) | Actor/assignee, inactive lịch sử, deny-by-default | Permission codes cuối cùng, API, audit security |
| Báo cáo | Dòng tiền và hạch toán bổ sung tách nguồn, chuyển nội bộ loại khỏi dòng tiền bên ngoài | P&L, COGS, cutoff/report reconciliation chưa chốt |

## Dependency chi tiết (không mở tác vụ Pending)

| ID | Nội dung | Trạng thái |
|---|---|---|
| DEP-CASH-01 | Số dư khởi tạo/cutover; không double count với lịch sử nhập; quy tắc sửa ngày/âm | Pending triển khai |
| DEP-CASH-02 | Hủy/đảo và hiệu lực hồi tố, as-of vs restated, backdate, số dư các kỳ, khóa đồng thời | Pending |
| DEP-CASH-03 | Nợ âm/credit, tổng vs chi tiết sau điều chỉnh, khoản chưa phân bổ, cap nhất quán; trả trước ngoài đơn đặt | Pending chi tiết; nguyên tắc cap/FIFO đã chốt |
| DEP-CASH-04 | Bàn giao COD, custody, đối soát nội bộ, phân bổ thu từng phần cho hàng/ship, cọc và cutoff | Pending chi tiết; Q07 và thời điểm thực nhận đã chốt |
| DEP-CASH-05 | RET-002 hàng đổi, phí/tax/refund; hủy nguồn hoặc hoàn cọc; NCC receivable | Pending, giữ gate nguồn |
| DEP-CASH-06 | Quỹ âm ngoại lệ tự động, dữ liệu lịch sử, phí transfer/tiền đang chuyển, chuyển quỹ/cancel chưa đủ hai vế | Pending |
| DEP-CASH-07 | Bank account setting, chuyển khoản thủ công, thẻ/mapping lịch sử, không ví mới; không tự remap | Pending UI/hợp đồng cũ |
| DEP-CASH-08 | P&L, doanh thu đủ điều kiện, kỳ, phân bổ chưa xác định, đối chiếu giữa report và BR-REV | Pending Báo cáo |
| DEP-CASH-09 | Quyền, API, idempotency, transaction isolation, PII, rounding, mã, hiệu lực timestamp, export | Pending Technical Design |
| DEP-CASH-10 | 13 ảnh thiếu, đặc biệt UI ngân hàng/tổng, loại, hủy, print/export, tooltip | Pending tham chiếu |
| DEP-CASH-11 | Semantics ba trạng thái lọc công nợ, bộ lọc rỗng, custom loại và scope operator | Pending UI/edge |

Các ghi chú cũ “chờ Sổ quỹ” được giải quyết về nguyên tắc trong CASH-D068–097, không tự động đóng toàn bộ dependency. Các phần còn thiếu vẫn bị gate. Hủy một khoản thực sự đã thu không phải là phương án hoàn tiền. Điều chỉnh công nợ không tạo thu chi giả. Không dùng một mã hóa đơn duy nhất làm khóa chống lặp cho mọi khoản thanh toán, vì thanh toán từng phần được phép.
