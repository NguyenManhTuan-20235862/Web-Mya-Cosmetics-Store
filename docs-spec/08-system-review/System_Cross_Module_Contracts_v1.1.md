# Hợp đồng nghiệp vụ liên module — Consolidation v1.1

**Trạng thái:** chỉ mục chuẩn hóa quy tắc đã duyệt, không phải quyết định nghiệp vụ mới. [SFB-01–10](System_Functional_Baseline_v1.0.md) và [Override Index](System_Override_Index_v1.0.md) là nguồn ưu tiên tại điểm mâu thuẫn đã nêu. Nguồn Thiết lập mới chưa có văn bản đối chiếu không được giả định đã override. Giữ mọi Pending.

| Hợp đồng | Quy tắc hiện hành | Gate còn mở | Nguồn |
|---|---|---|---|
| CM-01 Kho | 1 SKU vật lý/đơn vị cơ sở; tổng các dòng quy đổi; chặn xuất vượt tồn, kiểm tại mốc xuất; đặt hàng không giữ/trừ tồn. Tồn âm lịch sử giữ dấu, không tự sửa. | G01/G08: concurrency, cost âm, precision | SFB-01/07; inventory/stocktake rules |
| CM-02 Chứng từ | Bán tại shop theo mốc hóa đơn hợp lệ; giao hàng xuất đúng một lần lúc Đã lấy hàng. Kiểm kho tạm không đổi tồn; cân bằng theo snapshot; không hủy phiếu đã cân bằng MVP. | G01/G05: posting/reversal | SFB-01/05, DEL-D54, stocktake rules |
| CM-03 Thanh toán | Một sự kiện tiền thực có ID duy nhất, allocation riêng; tiền cọc không thu lại khi chuyển hóa đơn; không ghi tiền dự kiến. | G03/G08: partial, cutoff, đối soát, allocation | SFB-03/07, cashbook rules |
| CM-04 Trả/đổi | Trả theo hóa đơn hoàn tất, cap lũy kế theo dòng; hàng thực nhận đủ điều kiện mới hoàn kho bằng cost lịch sử; nhận hàng và hoàn tiền độc lập; giảm nợ không tạo thực chi. | G02/G05: RET-002 Draft, hàng đổi, phí, rollback | SFB-02/03/05/07 |
| CM-05 COD | Giao thành công không tự thu tiền; xác nhận thực nhận thủ công theo quyền; chuyển hoàn chỉ nhập lượng thực nhận đủ điều kiện đã xuất, không nhập trùng trả bán. | G04: custody, partial, phí, thiếu/hỏng | SFB-04, delivery rules |
| CM-06 Công nợ | Ledger có dấu, allocation tới chứng từ; điều chỉnh tổng không tự thay chi tiết hóa đơn hoặc sinh dòng tiền. | G03/G08: credit, cutoff, đối soát | SFB-03/07 |
| CM-07 Doanh thu | Dashboard/Cuối ngày mặc định thực thu tiền hàng; Bán hàng hai basis; Hàng hóa/Khách hàng/Nhân viên theo giá trị giao dịch theo nguồn; NCC theo giá trị nhập/trả. Đối soát cùng basis/kỳ/phạm vi/quyền. | G07/G08: cutoff, cost phù hợp basis | SFB-06/07, revenue rules |
| CM-08 Snapshot | Giá, cost, UOM, giảm giá và dữ liệu giao dịch lịch sử theo nguồn; không hồi tố từ sửa danh mục/bảng giá. Tổng phân bổ bằng số nguồn. | G08: precision, tie-break, phần dư | SFB-07 |
| CM-09 Hủy/khóa sổ | Chỉ mở hủy có quy tắc đầy đủ; posted facts không xóa. Khóa sổ là policy cần đối chiếu nguồn đã duyệt trước khi triển khai; không cấp phép hồi tố hoặc mở khóa tự động. | G05 + nguồn Khóa sổ thiếu | SFB-05; FRV-05 |
| CM-10 RBAC | Admin/Staff ở baseline nguồn; quyền chi tiết và trường nhạy cảm tách riêng, deny-by-default tại backend. Không cho staff tự cấp quyền. Mô hình role/account chi tiết phải đối chiếu quyết định mới nhất. | G06 + thiếu nguồn quản lý người dùng/bảo mật | SFB-09, FRV-06/07 |
| CM-11 Scope | Bỏ Kênh bán xuyên UI/API/filter/export/in; không tự xóa dữ liệu lịch sử. Một shop một kho, không nhóm khách hoặc đối tác giao hàng; các chức năng thiếu nguồn không tự kích hoạt. | G09 | SFB-08/10; phạm vi chat |
| CM-12 Mẫu in | 10 loại, 1 mặc định mỗi loại; chỉ chủ quản lý; staff chỉ in nếu có quyền nguồn; in lại dữ liệu lịch sử với bố cục mẫu được chọn; preview giả lập; không QR; không ghi kho/tiền. | P01/P02/P10/P12, G06 và hợp đồng nguồn chứng từ | PRINT-001 D01–85 |

## Quy tắc điều phối và thứ tự

- Các giải pháp kỹ thuật (atomic check-and-post, idempotency, audit, concurrency) là yêu cầu đáp ứng các hợp đồng, phương thức triển khai chưa chọn. Không dùng bảng này để bật G01–G10 hoặc ghi dữ liệu thật.
- Khi nguồn Thiết lập được thu hồi, đối chiếu precedence của Khóa sổ/đổi giờ/hủy, role/permission/session, precision tiền tệ, phí và COD; ghi nhận bất đồng thay vì tự quyết.
- Các test SYS-AC-01–22 là SPECIFIED, không phải PASS. [Test nguồn](../06-testing/system-acceptance-v1.0.md). [Đặc tả Mẫu in](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md).
