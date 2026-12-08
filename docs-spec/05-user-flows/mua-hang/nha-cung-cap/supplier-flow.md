# Luồng Nhà cung cấp v1.0

| Luồng | Trình tự | Ngoại lệ/điều kiện |
|---|---|---|
| Danh sách | vào → tải → tìm/lọc → trang hợp lệ → mở một inline | Đổi lọc/tìm xóa selection; đổi trang giữ selection, đóng inline. |
| Export | chọn qua trang hoặc bỏ chọn → Excel/CSV → kiểm quyền và phạm vi → xuất | lỗi giữ ngữ cảnh; không bật xóa hàng loạt. |
| Tạo/sửa NCC | modal → validate → lưu → refresh | tên bắt buộc, mã auto bất biến, không ghi nợ; từ phiếu nhập giữ dữ liệu đang lập. |
| Tạo nhóm | mở popup → tên/ghi chú → validate unique → lưu | nhóm phẳng; lỗi giữ form, không mất NCC draft. |
| Import | tải mẫu → chọn XLSX → validate toàn bộ → lỗi theo dòng hoặc nhập mới → refresh | không ghi đè, không nợ; identity/mẫu và rollback khi ghi còn mở. |
| Lịch sử | mở tab → tải phiếu → click mã → chi tiết nếu có quyền | nguồn phiếu và trạng thái theo Nhập hàng/Trả hàng nhập. |
| Thanh toán | nợ hiện tại → số tiền/phương thức → preview → xác nhận → kiểm quyền và nợ → commit nguyên tử → refresh | không vượt nợ; một phiếu chi liên kết, lỗi toàn bộ không thành công; Sổ quỹ chưa đặc tả. |
| Điều chỉnh | chọn tăng/giảm, số tiền, lý do → preview → xác nhận → chứng từ + ledger → refresh | không dòng tiền; vượt nợ/nợ âm Pending. |
| Chiết khấu | số tiền và ghi chú → preview → xác nhận → chứng từ giảm nợ → refresh | không dòng tiền; cap/điều kiện Pending. |

Nguồn [BR](../../../04-business-rules/supplier-rules.md) và [SCR-PUR-SUP-001](../../../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md). Mọi thao tác tài chính chỉ được triển khai khi đủ quyền và hợp đồng nguồn, không coi flow là test thực tế.
