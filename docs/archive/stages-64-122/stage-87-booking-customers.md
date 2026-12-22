# Chặng 87 · Khách hàng trên Phiếu đặt

**Chủ shop đã nghiệm thu ngày 20/12/2026.** Xem [tổng hợp chặng 87–92](stage-92-booking-pos-handoff.md).

Đối chiếu BOOK-001 (danh sách và quyền), BOOK-002 (lập phiếu, khách lẻ và người nhận), BOOK-003 (xử lý phiếu), ADR 0004/0005/0013/0014/0018 và Schedule (DB-09, BE-14, BE-34, API-04, FE-12). Chặng này chỉ hoàn thiện lát cắt khách hàng của màn thử, không đóng các mã công việc trên.

| Hạng mục | Kết quả chặng 87 |
| --- | --- |
| Chọn khách khi lập phiếu thử | Mặc định khách lẻ; có quyền xem hồ sơ mới được chọn khách đang hoạt động. Địa chỉ nhận hàng là tùy chọn và chỉ chọn từ địa chỉ SHIPPING đang hoạt động của đúng hồ sơ, cần thêm quyền xem liên hệ. |
| Lưu snapshot | Máy chủ lấy tên, mã và địa chỉ đã chọn từ hồ sơ. Thay đổi hồ sơ sau đó không sửa phiếu. Dữ liệu cũ không được suy đoán/backfill. Mã khách và dữ liệu liên hệ được phân quyền khi đọc; audit không ghi thông tin liên hệ. |
| Kho và hóa đơn | Lập/mở/hủy không giữ hoặc trừ tồn. Đặt vượt tồn được; số khách đặt chỉ là nhu cầu của phiếu đang mở. Chặn phiếu có khách cụ thể đi vào hóa đơn tiền mặt thử dành cho khách lẻ. |
| Chưa thực hiện | Phiếu từ Origin và đối soát, xử lý/giao hàng, đặt cọc, công nợ, lịch sử mua hàng và luồng lập hóa đơn thật. Khi làm INT-02 phải áp dụng DEC-WEB-003, không coi số điện thoại trùng là định danh và không dùng phiếu làm doanh thu. |

Xác minh trên dữ liệu thử: 14 ca tích hợp PostgreSQL cho Phiếu đặt/POS và 3 ca Chromium chạy qua API/PostgreSQL; typecheck backend, web và client đạt. Migration 046 không cho rollback làm mất snapshot đã ghi. Không chạy migration trên dữ liệu thật và không deploy.

## Kiểm lại trên nhánh chặng 92

- [x] `tests/integration/staff-permissions-http.test.ts` kiểm tra quyền trên cùng phiên Staff. Thiếu quyền xem khách thì không tạo được phiếu cho khách cụ thể. Thiếu quyền liên hệ thì không chọn được địa chỉ giao, không đọc được điện thoại hay địa chỉ và không mở được nháp có địa chỉ giao. Thu hồi quyền xem khách cũng loại mã khách khỏi kết quả tìm kiếm. Cấp lại đủ quyền thì mở được phiếu.
- [x] `tests/e2e/booking-demand.spec.ts` đạt 3/3 ca qua Chromium, API và PostgreSQL thử. Tên và địa chỉ trên phiếu giữ nguyên sau khi sửa hồ sơ. [Chặng 92](stage-92-booking-pos-handoff.md) đã mở rộng POS thử cho khách có hồ sơ mua tại quầy. Phiếu giao vẫn bị chặn.
