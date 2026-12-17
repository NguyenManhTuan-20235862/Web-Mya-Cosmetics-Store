# Kiểm kê Pending Thiết lập v1.9

Giữ nguyên trạng thái nguồn, triage B/N là đề xuất phạm vi chặn **nghiệp vụ liên quan**, không phải yêu cầu hoàn thành mọi nhánh trước khi bắt đầu kiến trúc. N không bật chức năng Pending, chỉ không cản phần đã đủ nguồn. 10 gate hệ thống G01–G10 vẫn mở theo [SFB](../08-system-review/System_Functional_Baseline_v1.0.md).

| Mã | Nội dung | Trạng thái gốc | Triage v1.8 | Triage đề xuất v1.9 | Nguồn |
|---|---|---|---|---|---|
| SEC:P01 | Popup xác thực khi xuất file | Pending | N | N | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P02 | Popup khi bật xác thực hai lớp | Đã có ảnh tham chiếu KiotViet; UI Mya chưa xác nhận riêng | N | N | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P03 | Giao diện đăng ký TOTP | Pending | N | N | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P04 | Giao diện nhập mã xác thực khi đăng nhập | Pending | N | N | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P05 | Quản lý thiết bị tin cậy | Pending | N | N | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P06 | Quản lý mã khôi phục | Pending | N | N | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P07 | Khôi phục 2FA cho Staff | Pending | B | B | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P08 | Khôi phục 2FA cho Admin | Pending | B | B | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P09 | Giao diện và hợp đồng dữ liệu quản lý phiên đăng nhập | Pending | B | B | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SEC:P10 | Cấu hình kỹ thuật giới hạn xác thực và lưu trữ bí mật | Pending | B | B | [SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| LOCK:P01 | Giao diện sau khi bật khóa sổ | Pending | N | N | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| LOCK:P02 | Bộ chọn ngày khóa sổ | Pending | N | N | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| LOCK:P03 | Popup xác nhận bật khóa sổ | Pending | N | N | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| LOCK:P04 | Popup xác nhận tắt khóa sổ | Pending | N | N | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| LOCK:P05 | Giao diện thay đổi ngày khóa sổ | Pending | N | N | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| LOCK:P06 | Thông báo khi chỉnh sửa giao dịch đã khóa | Pending | N | N | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| LOCK:P07 | Hành vi thực tế đối với các chứng từ liên kết | Pending | B | B | [SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| AUDIT:P01 | Dropdown chọn nhân viên. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P02 | Dropdown chọn tính năng. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P03 | Dropdown chọn thao tác. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P04 | Dropdown lựa chọn thời gian. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P05 | Tooltip nút `i` cạnh bộ lọc thời gian. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P06 | File Excel thực tế khi xuất lịch sử. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P07 | Chi tiết lịch sử của các loại giao dịch khác. | Pending | N | N | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P08 | Chính sách lưu trữ, lưu trữ dài hạn và thời hạn bảo quản lịch sử. | Pending | B | B | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| AUDIT:P09 | Ma trận ánh xạ mã sự kiện audit với toàn bộ feature ID trong baseline hiện có. | Pending | B | B | [SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| PRINT:P01 | Danh sách đầy đủ trường dữ liệu khi gõ `/` | Pending (tiêu đề nguồn) | B | B | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P02 | Danh sách trường dữ liệu từng loại chứng từ | Pending (tiêu đề nguồn) | B | B | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P03 | Giao diện Source | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P04 | Popup chèn/chỉnh bảng | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P05 | Popup chèn ảnh | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P06 | Giao diện nhiều mẫu | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P07 | Giao diện và luồng xóa, sao chép, chọn mặc định | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P08 | Hộp thoại xác nhận Đặt lại | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P09 | Giao diện In thử thực tế | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P10 | Giao diện chọn mẫu từ các module | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P11 | Mẫu tem mã vạch (không thuộc 10 loại đã duyệt) | Pending (tiêu đề nguồn) | B | B | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| PRINT:P12 | Mẫu gợi ý chi tiết ngoài hóa đơn | Pending (tiêu đề nguồn) | N | N | [SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |
| GOODS:SGO-P01 | Danh sách đơn vị tính khi đã có dữ liệu | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P02 | Danh sách thuộc tính khi đã có dữ liệu | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P03 | Popup sửa thuộc tính | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P04 | Popup xác nhận xóa nhóm hàng | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P05 | Đổi thứ tự hiển thị nhóm hàng cấp con | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P06 | Danh sách thương hiệu khi đã có dữ liệu | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P07 | Popup sửa, xóa thương hiệu | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P08 | Danh sách vị trí khi đã có dữ liệu | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P09 | Popup sửa, xóa vị trí | Pending | N | N | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| GOODS:SGO-P10 | Thiết lập chi tiết quản lý lô, hạn sử dụng | Pending | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-01 | Product / danh mục, ID, quy ước đếm và quan hệ lịch sử, API dùng chung; hợp đồng kỹ thuật Pending. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-02 | Inventory / Purchase / Returns / Invoice / Stocktake; SFB-01 và phương pháp WAC đã chốt, G01 và các gate giá vốn/tồn âm/đồng thời vẫn Pending. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-03 | RBAC / Audit; mã quyền, endpoint, định danh actor, đồng bộ cache, giao dịch và test phân quyền còn Pending; không cho staff tự cấp quyền. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-04 | Thiết lập Đơn hàng, chính sách sửa thời gian và đường dẫn đích; chờ màn tương ứng, không bật cấu hình tạm. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-05 | Lô/HSD xuyên Nhập, Trả nhập, Hóa đơn, Trả bán, Kiểm kho, Báo cáo, Thẻ kho; Pending, không kích hoạt. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-06 | Bảng giá, bộ lọc, báo cáo và tìm kiếm; thứ tự nhóm dùng chung; chi tiết gắn danh mục lịch sử và cập nhật cache chưa chốt. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| SGO-DEP-07 | 10 hạng mục ảnh P01–P10, không yêu cầu thử thao tác xóa trên dữ liệu thật. Hình thức populated list/confirm chưa quan sát; yêu cầu chức năng đã được chốt, không đồng nghĩa mẫu UI thật đã xác minh. | Theo nguồn; không đóng | B | B | [settings-goods-pending-v1.0.md](traceability/settings-goods-pending-v1.0.md) |
| PUR:P01 | Giao diện sau khi bật quản lý chi phí nhập hàng | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| PUR:P02 | Danh sách loại chi phí nhập hàng | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| PUR:P03 | Form tạo và chỉnh sửa loại chi phí | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| PUR:P04 | Giao diện phiếu nhập hàng có chi phí phát sinh | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| PUR:P05 | Phương pháp phân bổ chi phí vào giá vốn | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| PUR:P06 | Xử lý chi phí khi trả hàng nhập | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| PUR:P07 | Liên kết chi phí với Sổ quỹ, công nợ và báo cáo | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| ORD:P01 | Giao diện khi bật giới hạn thời gian trả hàng | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P02 | Popup xác nhận hoàn thành đơn hàng thực tế | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P03 | Giao diện và nghiệp vụ in báo giá | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P04 | Danh sách loại thu khác khi đã có dữ liệu | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P05 | Form chỉnh sửa và xóa loại thu khác | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P06 | Tooltip giá trị thu khác và cơ sở tính phần trăm | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P07 | Áp dụng đồng thời nhiều loại thu khác | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P08 | Hoàn lại khoản thu khác khi trả hàng một phần | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| ORD:P09 | Luồng ngoại lệ trả hàng quá hạn | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| CUS:P01 | Giao diện sau khi bật cảnh báo công nợ | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) |
| CUS:P02 | Form thiết lập hạn mức công nợ | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) |
| CUS:P03 | Thiết lập thời hạn công nợ | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) |
| CUS:P04 | Cảnh báo công nợ tại màn hình bán hàng | Pending | X — cần triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) |
| CUS:P05 | Hành vi của KiotViet khi thay đổi trường thông tin bắt buộc | Pending | X — cần triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) |
| CASH:P01 | Giao diện danh sách khi đã có tài khoản ngân hàng. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P02 | Dropdown danh sách ngân hàng thực tế. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P03 | Menu thao tác của tài khoản đã tạo. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P04 | Form chỉnh sửa tài khoản ngân hàng thực tế. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P05 | Popup xác nhận xóa tài khoản. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P06 | Hành vi ngừng hoạt động và kích hoạt lại trên KiotViet. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P07 | Giao diện chọn tài khoản trong các giao dịch chuyển khoản. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| CASH:P08 | Quy tắc ánh xạ thanh toán bằng thẻ và các giao dịch lịch sử chưa gắn tài khoản. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| DEL:PENDING-01 | Giao diện xác nhận thực nhận hàng chuyển hoàn. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| DEL:PENDING-02 | Giao diện xử lý hàng chuyển hoàn bị thiếu, mất hoặc hư hỏng. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| DEL:PENDING-03 | Quy trình chi tiết hoàn tiền và xử lý COD khi chuyển hoàn. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| DEL:PENDING-04 | Xử lý phí vận chuyển phát sinh khi chuyển hoàn. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| DEL:PENDING-05 | Các điều kiện chuyển trạng thái và posting kho chưa chốt tại baseline Vận đơn. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| DEL:PENDING-06 | Giao diện thông báo và xử lý lỗi thực tế chưa có ảnh. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| STORE:PENDING-01 | Giao diện thực tế khi nhấn Chọn ảnh đại diện. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) |
| STORE:PENDING-02 | Giao diện sau khi đã tải logo và thao tác thay thế, xóa logo. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) |
| STORE:PENDING-03 | Vị trí, kích thước và cách hiển thị logo trên từng mẫu in. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | N | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) |
| STORE:PENDING-04 | Khi in lại chứng từ cũ, sử dụng thông tin cửa hàng hiện tại hay thông tin tại thời điểm tạo chứng từ. | Pending | X — chưa triage chi tiết; không bật nhánh Pending | B | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) |
| CURRENCY:PENDING-01 | Danh sách lựa chọn thập phân thực tế trong dropdown của KiotViet. | Pending | N | N | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); TXT L173 |
| CURRENCY:PENDING-02 | Giao diện và thông báo khi lưu thay đổi định dạng trên KiotViet. | Pending | N | N | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); TXT L174 |
| CURRENCY:PENDING-03 | Precision và Scale chính xác của từng trường tiền tệ trong database. | Pending | B | B | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); TXT L175 |
| CURRENCY:PENDING-04 | Quy tắc định dạng chi tiết trong từng mẫu in. | Pending | N | N | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); TXT L176 |
| CURRENCY:PENDING-05 | Xử lý giá vốn khi tồn kho âm, tiếp tục theo dependency của module Hàng hóa. | Pending | B | B | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); TXT L177 |
| USER:P01 | Giao diện chi tiết khi nhấn vào một tài khoản | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L239 |
| USER:P02 | Form chỉnh sửa tài khoản | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L240 |
| USER:P03 | Popup ngừng hoạt động | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L241 |
| USER:P04 | Popup kích hoạt lại tài khoản | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L242 |
| USER:P05 | Giao diện đặt lại mật khẩu | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L243 |
| USER:P06 | Thao tác khi chọn nhiều tài khoản | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L244 |
| USER:P07 | Giới hạn truy cập theo ngày và khung giờ | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L245 |
| USER:P08 | Chi tiết các quyền con trong từng nhóm | Pending | N | N | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L246 |
| USER:P09 | Cơ chế bổ sung Admin | Pending | B | B | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L247 |
| USER:P10 | Ma trận quyền kỹ thuật đầy đủ và mapping API | Pending | B | B | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); TXT L248 |
