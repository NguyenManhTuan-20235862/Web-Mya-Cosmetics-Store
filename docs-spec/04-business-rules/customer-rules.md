# BR-CUST — Khách hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.



| Mã | Quy tắc |
|---|---|
| BR-CUST-001 | Tối đa 10 đối tượng |
| BR-CUST-002 | Xếp giảm dần theo giá trị mua |
| BR-CUST-003 | Giá trị là tiền hàng đã thanh toán sau giảm trừ |
| BR-CUST-004 | Gộp giao dịch thiếu mã khách vào Khách lẻ |
| BR-CUST-005 | Khách lẻ chiếm một vị trí nếu thuộc Top 10 |
| BR-CUST-006 | Khách lẻ là nhóm giao dịch tổng hợp |
| BR-CUST-007 | Khách có mã được thống kê riêng |
| BR-CUST-008 | Giữ lịch sử khách vô hiệu hóa |
| BR-CUST-009 | Mặc định Tháng này |
| BR-CUST-010 | Tooltip hiển thị đầy đủ giá trị |
| BR-CUST-011 | Trống hiển thị Chưa có dữ liệu |

## Công nợ khi khách trả hàng — SRET-D60–65

Chỉ cấn trừ phần nợ còn lại của hóa đơn gốc trước khi hoàn. Nghĩa vụ hoàn chưa chi theo dõi riêng, không coi là cash out; không cấn trừ hóa đơn khác. Nguồn sổ chi tiết công nợ và Sổ quỹ Pending. [BR-SRET](sales-return-rules.md)


## Quản trị khách hàng — baseline CUS v1.0 (04/12/2026)

BR-CUST-001–011 phía trên là **quy tắc Top khách Dashboard**, không dùng thay cho Tổng bán trong hồ sơ. Nguồn [SCR-CUS-001](../02-screen-specs/khach-hang/SCR-CUS-001.md) và [quyết định](../07-management/decisions/customer-decisions-v1.0.md).

| ID | Quy tắc hiện hành |
|---|---|
| BR-CUS-001 | Không nhóm khách hàng, không chi nhánh, không chiết khấu thanh toán khách hoặc QR khách. Không thay đổi nhóm NCC, chiết khấu hàng, QR hóa đơn ngoài phạm vi. |
| BR-CUS-002 | Customer ID bất biến; mã unique; tên bắt buộc; cảnh báo điện thoại trùng không gộp. |
| BR-CUS-003 | Hồ sơ khách mới active, nợ 0; không ghi số dư trực tiếp. |
| BR-CUS-004 | Địa chỉ giao snapshot; địa chỉ hồ sơ và xuất hóa đơn riêng; một mặc định; lịch sử giữ nguyên. |
| BR-CUS-005 | Ngừng hoạt động không giao dịch bán mới, vẫn xử lý nghĩa vụ cũ; xóa thật Pending. |
| BR-CUS-006 | Tổng bán là giá trị hàng hóa đơn hoàn thành hợp lệ sau giảm giá, loại khoản thu hộ; tổng net trừ trả hợp lệ theo kỳ ngày trả; không phải doanh thu thực thu. |
| BR-CUS-007 | Khách lẻ không hồ sơ giả, không công nợ không định danh. |
| BR-CUS-008 | Ledger signed: bán +, thu −, trả −, hoàn thực chi +, điều chỉnh delta; lưu lịch sử, không tính lại dư theo lọc. |
| BR-CUS-009 | Thu nợ >0, không vượt nghĩa vụ hợp lệ đã xác minh; vượt nợ/tiền trả trước Pending. |
| BR-CUS-010 | FIFO mặc định; phân bổ thủ công không vượt từng hóa đơn và tổng thu; không tự thu lại khoản cọc/COD/credit chưa phân bổ. |
| BR-CUS-011 | Một lần thực thu một chứng từ dùng chung Sổ quỹ; chỉ doanh thu thực thu đủ điều kiện; phân bổ lại không ghi thu mới. |
| BR-CUS-012 | Điều chỉnh target−old, bắt buộc lý do, không sửa chi tiết hóa đơn, không thu/chi/doanh thu giả; chênh lệch theo dõi riêng. |
| BR-CUS-013 | Trả hàng ưu tiên nghĩa vụ hóa đơn gốc, hoàn thực tế phần hợp lệ; không tự cấn hóa đơn khác. |
| BR-CUS-014 | Import hồ sơ không ghi công nợ; export theo quyền/selection; không xuất dữ liệu nhạy cảm mặc định. |
| BR-CUS-015 | Thanh toán/điều chỉnh không có biến động kho; audit và phân quyền, chống trùng. |
| BR-CUS-016 | Không giới hạn bảng giá theo nhóm khách; PRICE-D31 và điều kiện nhóm trong D33 bị thay thế. Giữ thời gian, trạng thái và người tạo. |

Nguồn giao dịch: [revenue](revenue-rules.md), [booking](booking-rules.md), [sales return](sales-return-rules.md), [delivery](delivery-rules.md), [pricing](pricing-rules.md). Hợp đồng tài chính chi tiết và xử lý ngoại lệ xem Dependency Register; không đánh dấu đã triển khai.

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Thu nợ thực nhận dùng chung voucher; FIFO/manual, tiền chưa phân bổ, cap nghĩa vụ đủ điều kiện; không trừ credit hai lần. Vượt nợ chặn trừ trả trước đã hỗ trợ. Điều chỉnh không tiền không tạo voucher. Nghĩa vụ hoàn chưa trả không là chi. Nợ âm, đối chiếu tổng/chi tiết và refund/hàng đổi vẫn Pending. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Nút Thêm khách ở ô tìm khách của Bán hàng và Đặt hàng chỉ khi có `customer.create`. Dùng đúng form/API khách hàng ở chế độ rút gọn với tên, SĐT và trường bắt buộc theo thiết lập; điền sẵn từ tìm kiếm không kết quả. Cho chọn khách đã có khi cảnh báo trùng hoặc tiếp tục tạo mới. Lưu xong chọn khách vào đơn, giữ giỏ, giảm giá, ghi chú và tab; mất mạng gửi lại không sinh thêm hồ sơ.
