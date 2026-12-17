# Danh mục quyền sơ bộ v0.1 — PROPOSED

Xem [bản bổ sung ARC-03](employee-permission-catalog-v0.2.md) để đối chiếu quyền từng API, phạm vi chứng từ, báo cáo, sổ quỹ và thiết lập.

Phân nhóm tham chiếu 60 quyết định và feature/screen hiện hành. Prefix và tên quyền trong bảng là tên logic ứng viên, chưa phải mã API đã xác nhận. Quy tắc quyền nền đã chốt, ma trận role/field/state/endpoint còn Pending. Không dùng bảng để bật tính năng chưa hoàn thiện.

| Module | Prefix | Quyền ứng viên | Căn cứ / giới hạn |
|---|---|---|---|
| Dashboard | `dashboard` | view, revenue.view, inventory.quantity.view, inventory.value.view, customers.rank.view, activity.view | FT-DASH-001–006; quyền xem số lượng/tiền tách |
| Hàng hóa | `product` | view, create, edit, cost.view, saleprice.view, stock.adjust, export | SCR-PRODUCT-001; chỉ bật nghiệp vụ đã duyệt |
| Kiểm kho | `stocktake` | view, create, edit.draft, balance, cancel.draft, import, export, print | SCR-IC-001/002; không hủy phiếu đã cân bằng |
| Thiết lập giá | `price` | view, edit, list.create, bulk.edit | FT-PRICE-011; không áp dụng nhóm khách |
| Nhà cung cấp | `supplier` | view, create, edit, debt.view, debt.pay, debt.adjust, import, export | SCR-PUR-SUP-001/002; chiết khấu NCC không tự loại bỏ, guard riêng |
| Nhập hàng | `purchase` | view, create, edit.draft, complete, cancel, export, print | SCR-PUR-IMP-001/002; hủy tuân trạng thái |
| Trả hàng nhập | `purchase_return` | view, create, edit.draft, complete, cancel, export, print | SCR-PUR-RET-001/002; guard BR nguồn |
| Đặt hàng | `booking` | view, create, edit, process, cancel, export, print | SCR-ORD-BOOK-001/002/003; không giữ/trừ tồn |
| Hóa đơn | `invoice` | view, create, edit, cancel, export, print, payment.collect, seller.assign | SCR-ORD-INV-001/002; không mở tab bị loại |
| Trả hàng | `sales_return` | view, create, edit, cancel, export, print, refund | SCR-ORD-RET-001/002; RET-002 draft; create/refund chưa đủ hợp đồng |
| Vận đơn | `shipment` | view, edit, assign, status.update, cod.confirm, export, print | BR-SHIP/DEL; COD posting còn Pending |
| Quản lý giao hàng | `delivery` | quantity.view, finance.view, export | BR-DEL; chỉ xem và điều hướng |
| Khách hàng | `customer` | view, create, edit, deactivate, reactivate, debt.view, debt.collect, debt.adjust, sensitive.view, import, export | SCR-CUS-001; không nhóm, chiết khấu thanh toán hoặc QR |
| Toàn hệ thống | `finance` | saleprice.view, cost.view, revenue.view, profit.view, debt.view | EMP-D52; phân tách dữ liệu và phạm vi đối tượng |
| Nhân viên | `employee` | manage (Admin-only), self.account (own only) | Không cấp Staff quyền quản trị; dropdown có scope riêng |

**Quyền và phạm vi:** quyền hành động không tự cấp quyền xem dữ liệu tài chính; kiểm tra cả quyền truy cập tài nguyên và quyền trường. Mỗi export cần quyền export tương ứng và quyền đọc dữ liệu nguồn; không cấp qua chọn tất cả nếu chức năng chưa triển khai. Tách quyền gán assignee theo nghiệp vụ, không cho sửa actor. Quyền Admin-only không đưa vào checklist Staff. Quyền điều chỉnh công nợ đặc biệt do Admin cấp rõ ràng. Khi module được bổ sung, quyền mới mặc định false. Không tự cấp quyền trên frontend.

Sổ quỹ, Báo cáo, Bán hàng, Thiết lập chưa có ma trận chính thức; chỉ ghi nhu cầu quyền tương lai, chưa tạo quyền sử dụng chức năng. Các action hủy/print/import/refund có dependency phải tuân phạm vi và trạng thái tương ứng; không chuyển Pending thành Confirmed. [BR-EMP](../04-business-rules/employee-rules.md).

## Bổ sung Sổ quỹ (CASH-D109–112)

Thay ghi chú “chưa có quyền Sổ quỹ” bằng danh mục nghiệp vụ đã xác nhận; mã sau là PROPOSED, chưa phải ma trận cuối.

| Nhóm quyền | Mã đề xuất | Điều kiện |
|---|---|---|
| Xem danh sách, số dư | `cashbook.view`, `cashbook.balance.view` | Tách quyền tiền, backend kiểm tra |
| Thu, chi thủ công | `cashbook.receipt.create`, `cashbook.expense.create` | Cấp riêng |
| Sửa, hủy, điều chỉnh | `cashbook.edit`, `cashbook.cancel`, `cashbook.adjust` | Gate nghiệp vụ, lý do khi cần |
| In, xuất, audit | `cashbook.print`, `cashbook.export`, `cashbook.audit.view` | Không vượt quyền xem tài chính |
| Chuyển quỹ | `cashbook.transfer` | Hai vế nguyên tử |
| Thiết lập | `cashbook.bank.manage`, `cashbook.category.manage`, `cashbook.opening.manage` | Admin only |

Nguồn tự động không cần quyền tạo phiếu thủ công nhưng phải có quyền nghiệp vụ tương ứng. Staff mới deny-by-default; không kích hoạt tính năng Pending. [BR-CASH](../04-business-rules/cashbook-rules.md).

## Bổ sung Báo cáo cuối ngày (REPORT-D071–075)

Mã logic PROPOSED: `report.daily.view`, `report.daily.revenue.view`, `report.daily.receipts.view`, `report.daily.all_employees.view`, `report.daily.export.pdf`, `report.daily.export.xlsx`, `report.daily.print`; quyền đọc dữ liệu khách/tài chính theo quyền nguồn, kiểm tra field/row và total/export. Không mặc định cấp cho Staff; ma trận chi tiết Pending. Sáu màn còn lại chưa có quyền chức năng chính thức; không cấp quyền cho hai màn EXCLUDED. [BR-REPORT](../04-business-rules/report-daily-rules.md).

## Bổ sung Báo cáo bán hàng (RSALES-D090–095)

Mã logic PROPOSED: `report.sales.view`, `report.sales.revenue.view`, `report.sales.cost.view`, `report.sales.profit.view`, `report.sales.all_employees.view`, `report.sales.export.pdf`, `report.sales.export.xlsx`, `report.sales.print`. Default deny Staff; scope nguồn, field/row/tổng/tooltip, audit export; ma trận kỹ thuật Pending. [BR-RSALES](../04-business-rules/report-sales-rules.md).
