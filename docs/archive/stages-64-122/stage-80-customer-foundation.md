# Chặng 80: Bắt đầu Khách hàng

Căn cứ [SCR-CUS-001](../../../docs-spec/02-screen-specs/khach-hang/SCR-CUS-001.md), BR-CUS-001–016 và [ADR 0013](../../adr/0013-payment-and-cod.md). DB-10 và BE-13 **Đang làm**, không phải nghiệm thu hoàn chỉnh.

- DB-10: migration 041 chỉ thêm nền hồ sơ và ba mục đích địa chỉ riêng, ràng buộc mã duy nhất, điện thoại chuỗi, nhóm không tồn tại, tối đa một mặc định giao đang hoạt động. Không seed khách lẻ hoặc số dư. Migration xuống chỉ cho bảng trống.
- BE-13: hàm nội bộ phát hiện điện thoại đã dùng ở cả hai vị trí, trả boolean và không tự gộp. Chưa mở HTTP/UI để không trả PII trước khi xác định quyền/AC. Mã tự sinh phải dùng bộ đếm DB-14 trong transaction khi thêm lệnh ghi. Việc kiểm phường thuộc tỉnh dùng danh mục chung ở lớp dịch vụ khi nối API.
- Địa chỉ chứng từ sẽ sao chép snapshot tại lúc lập/chốt; không dùng bản ghi hiện tại để render lịch sử. Chưa sửa bảng bán hay giao hàng. Chưa lập sổ công nợ, allocation, thu nợ, lịch sử bán/trả hay nhập dữ liệu. Cần ràng buộc tổng phân bổ không vượt nguồn trong transaction và xác định nguồn thu đã ghi trước khi cho phép chuyển động tiền.
- Giữ thông tin xuất hóa đơn nhạy cảm, ảnh, xóa thật và công nợ ngoài lần đặt nền này. Không đổi dữ liệu thật, không deploy.

Sau review B01 và M01, migration 041 chặn đổi ID, người tạo và ngày tạo ở PostgreSQL. Cho phép sửa mã và tên. Ca `customer-directory-foundation.test.ts` kiểm tra cả tab, xuống dòng, khoảng trắng Unicode, địa chỉ rỗng và rollback. Đã chạy lại cùng `inventory-migrations.test.ts` trên PostgreSQL 18, đạt 3/3 ca.

Migration 041 được sửa trước khi merge. Database thử đã chạy bản 041 cũ cần dùng schema thử mới để kiểm bản này. Không rollback bảng có dữ liệu.

Kiểm cục bộ: lint, typecheck, build, 62 unit và 9 ca PostgreSQL 18 đạt (4 bộ, bao gồm nền Khách hàng, NCC, giá và PDF). Đã kiểm migrate lên/xuống khi trống, từ chối rollback khi có hồ sơ, mã trùng, số điện thoại dùng chung và địa chỉ mặc định.
