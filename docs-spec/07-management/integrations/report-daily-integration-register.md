# Hợp đồng tích hợp và dependency — Báo cáo cuối ngày

## Nguồn chuẩn

| Nguồn | Sử dụng | Không được suy diễn |
|---|---|---|
| [BR-REV](../../04-business-rules/revenue-rules.md), Dashboard | Ghi nhận tiền hàng thực thu, phân bổ và hoàn tiền | Không coi doanh thu = tổng giá hóa đơn hoặc tổng thu quỹ. |
| [Hóa đơn](../../04-business-rules/invoice-create-rules.md) | Giá/giảm lịch sử, người bán/actor, giao hàng | Không nhân toàn bộ hóa đơn theo payment; checkout chi tiết còn mở. |
| [Đặt hàng](../../04-business-rules/booking-rules.md) | Cọc đã nhận và phân bổ | Không tính đơn đặt là bán; không thu lại cọc. |
| [Trả hàng](../../04-business-rules/sales-return-rules.md) | Giá trị trả, cấn nợ, hoàn tiền đủ điều kiện | Không trừ thực thu do chỉ cấn nợ; RET-002 vẫn Draft. |
| [Vận đơn](../../04-business-rules/shipment-rules.md), [Giao hàng](../../04-business-rules/delivery-rules.md) | COD thực nhận, sự kiện giao/hoàn | Không lấy COD dự kiến; giao thành công không đủ để xác nhận tiền. |
| [Kho](../../04-business-rules/inventory-rules.md), [Hàng hóa](../../04-business-rules/product-rules.md) | SKU, đơn vị và lượng hợp lệ | Không đổi tồn, không cộng đơn vị không tương thích. |
| [Sổ quỹ](../../04-business-rules/cashbook-rules.md) | Phiếu thực thu/chi, signed amount, transfer, số dư | Không tính KPI tồn từ tập lọc chi tiết; không cộng transfer nội bộ vào thu chi ngoài. |
| [Khách hàng](../../04-business-rules/customer-rules.md), [Nhân viên](../../04-business-rules/employee-rules.md) | ID, lịch sử và scope | Không tái tạo nhóm khách; không loại actor cũ khỏi lịch sử; không cấp quyền ngầm. |

## Pending nghiệp vụ/kỹ thuật

| ID | Điều kiện cần giải quyết | Gate |
|---|---|---|
| DEP-REPORT-001 | Định nghĩa chính xác grain dòng báo cáo theo sale vs recognition event; mapping date header, nhiều lần thanh toán, phân bổ theo phương thức; phân biệt ngày nhận cọc và ngày đủ điều kiện; event ID, cutoff | Không chốt số liệu production trước đối chiếu BR-REV và Sổ quỹ |
| DEP-REPORT-002 | Định nghĩa cột Doanh thu/Thực thu/Thu khác/Phí trả hàng, thu hộ, VAT, phí giữ lại, rounding allocation; kiểm chứng báo cáo có dữ liệu | Không gán số 0 cho nguồn thiếu, VAT không bật |
| DEP-REPORT-003 | RET-002 hàng đổi, hoàn một phần, cấn nợ, COD custody/fee, cancellation reversal/as-of và kỳ lịch sử; không đóng các gate cũ | Chỉ dùng sự kiện nguồn đủ điều kiện |
| DEP-REPORT-004 | Mốc tính số lượng theo nguồn, trả/chuyển hoàn không đúp, SKU/đơn vị, quy đổi và tổng hỗn hợp | Không thống kê lượng sai hoặc lặp payment |
| DEP-REPORT-005 | Mẫu Hàng hóa/Thu chi, bộ lọc áp dụng theo mode; thanh toán thẻ/ví lịch sử, mapping actor/seller/cashier; lọc khu vực không thêm nếu chưa duyệt | Không tự remap phương thức hoặc bỏ dữ liệu lịch sử |
| DEP-REPORT-006 | Thu chi: xác định phạm vi quỹ, trình bày transfer và subtotal có lọc so với KPI; số dư đầu kỳ, cutoff/hủy hồi tố từ CASH | Không biến subtotal thành tồn quỹ |
| DEP-REPORT-007 | RBAC role/field/row/export, audit schema, quyền truy xuất snapshot, API, độ chính xác và biên ngày/giờ, hiệu năng, limit, print/Excel template | Technical Design và test thật Pending |
| DEP-REPORT-008 | Sáu màn hình còn lại và các dropdown/ảnh chưa xác minh | Không coi toàn module đã chốt |

9 ảnh Pending tại [reference](../../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md). Việc loại bỏ Báo cáo tài chính chỉ áp dụng UI/route; giữ accounting flag và ledger. Form Sổ quỹ không có liên kết Xem báo cáo nếu đích là màn hình tài chính bị loại; không tự điều hướng sang Cuối ngày. Danh mục thu chi và hạch toán vẫn giữ. Các ghi chú cũ về Báo cáo tài chính chỉ được hiểu như dependency dữ liệu, không cho mở menu bị loại.

## Tiến độ cập nhật

SCR-REPORT-002 đã baseline giới hạn; DEP-REPORT-008 còn 5 màn chưa phân tích và ảnh Pending. Xem [integration bán hàng](report-sales-integration-register.md). Không đóng các gate nguồn khác.
