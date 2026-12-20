# Chặng 87 · Khách hàng trên Phiếu đặt

Đối chiếu BOOK-001 (danh sách và quyền), BOOK-002 (lập phiếu, khách lẻ và người nhận), BOOK-003 (xử lý phiếu), ADR 0004/0005/0013/0014/0018 và Schedule (DB-09, BE-14, BE-34, API-04, FE-12). Chặng này chỉ hoàn thiện lát cắt khách hàng của màn thử, không đóng các mã công việc trên.

| Hạng mục | Kết quả chặng 87 |
| --- | --- |
| Chọn khách khi lập phiếu thử | Mặc định khách lẻ; có quyền xem hồ sơ mới được chọn khách đang hoạt động. Địa chỉ nhận hàng là tùy chọn và chỉ chọn từ địa chỉ SHIPPING đang hoạt động của đúng hồ sơ, cần thêm quyền xem liên hệ. |
| Lưu snapshot | Máy chủ lấy tên, mã và địa chỉ đã chọn từ hồ sơ. Thay đổi hồ sơ sau đó không sửa phiếu. Dữ liệu cũ không được suy đoán/backfill. Mã khách và dữ liệu liên hệ được phân quyền khi đọc; audit không ghi thông tin liên hệ. |
| Kho và hóa đơn | Lập/mở/hủy không giữ hoặc trừ tồn. Đặt vượt tồn được; số khách đặt chỉ là nhu cầu của phiếu đang mở. Chặn phiếu có khách cụ thể đi vào hóa đơn tiền mặt thử dành cho khách lẻ. |
| Chưa thực hiện | Phiếu từ Origin và đối soát, xử lý/giao hàng, đặt cọc, công nợ, lịch sử mua hàng và luồng lập hóa đơn thật. Khi làm INT-02 phải áp dụng DEC-WEB-003, không coi số điện thoại trùng là định danh và không dùng phiếu làm doanh thu. |

Xác minh trên dữ liệu thử: 14 ca tích hợp PostgreSQL cho Phiếu đặt/POS và 3 ca Chromium chạy qua API/PostgreSQL; typecheck backend, web và client đạt. Migration 046 không cho rollback làm mất snapshot đã ghi. Không chạy migration trên dữ liệu thật và không deploy.
