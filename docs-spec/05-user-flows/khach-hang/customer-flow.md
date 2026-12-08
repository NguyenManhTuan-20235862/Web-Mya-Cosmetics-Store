# User flows — Khách hàng

| Flow | Luồng chính | Ngoại lệ |
|---|---|---|
| CUS-F01 | Vào danh sách → lọc/tìm → mở 1 inline → chọn tab | Empty/error tách riêng; reset selection khi lọc |
| CUS-F02 | + Khách hàng → nhập → validate → Lưu → refresh | Trùng điện thoại cảnh báo; trùng mã lỗi; dirty confirm |
| CUS-F03 | Chi tiết → Chỉnh sửa hoặc ghi chú → Lưu | Không đổi ID/lịch sử; thiếu quyền chặn |
| CUS-F04 | Địa chỉ → + Địa chỉ mới → Xong → chọn khi tạo hóa đơn giao → snapshot | Địa chỉ thiếu không được giao; ngừng địa chỉ giữ snapshot |
| CUS-F05 | Lịch sử → mã giao dịch → mở nguồn hoặc xuất | Không quyền không mở/xuất |
| CUS-F06 | Công nợ → Thanh toán → nhập tiền → preview FIFO/manual → xác nhận → phiếu thu dùng chung → in tùy chọn | Dư thay đổi revalidate; vượt nợ/credit chưa rõ xử lý Pending; cancel in giữ chứng từ |
| CUS-F07 | Công nợ → Điều chỉnh → target/reason → preview delta → xác nhận → ledger độc lập | Không sửa chi tiết hóa đơn, không tiền thật; delta 0 không ghi (đề xuất) |
| CUS-F08 | Ngừng hoạt động → xác nhận → giữ lịch sử; kích hoạt lại theo quyền | Không giao dịch mới; không cascade; xóa thật Pending |
| CUS-F09 | Import → mẫu XLSX → validate tất cả → báo lỗi / ghi theo hợp đồng | Hợp đồng chi tiết Pending, không nhập nợ |
| CUS-F10 | Chọn hoặc lọc → ... Xuất file → kiểm tra quyền → tải | Không rò dữ liệu nhạy cảm |

Chi tiết [màn hình](../../02-screen-specs/khach-hang/SCR-CUS-001.md). Không có flow nhóm khách, chiết khấu thanh toán hoặc QR khách.
