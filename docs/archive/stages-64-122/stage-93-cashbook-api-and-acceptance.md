# Chặng 93 · Hợp đồng API-04 dự kiến và kiểm thử Sổ quỹ

- [x] Chủ shop đã nghiệm thu hợp đồng và ca kiểm thử Sổ quỹ ngày 20/12/2026. Xem [kết quả chặng 93–98 và phần còn mở](stage-98-cashbook-acceptance.md).

Bảng dưới ghi lại thiết kế ban đầu ở chặng 93. Các API đã triển khai từ chặng 94 đến 98 dùng hợp đồng trong [OpenAPI](../../openapi.yaml) và client sinh từ hợp đồng đó. Mọi đường dưới dùng tiền tố `/api/v1`.

| Chặng | Hợp đồng dự kiến | Ràng buộc |
| --- | --- | --- |
| 94 | `GET/POST /cashbook/accounts`, `PATCH /cashbook/accounts/{id}` | Admin, `requestId` lệnh tạo, `expectedVersion` sửa, lựa chọn quỹ đã xác nhận, không tiết lộ số đăng nhập/OTP; không hard-delete có tham chiếu |
| 95 | `GET /cashbook/vouchers`, `GET /cashbook/vouchers/{id}` | Mã, ID, quỹ, loại, số có dấu, thời gian, trạng thái, nguồn được phép xem. List lọc mã, ngày VN, quỹ và loại, phân trang sort `postedAt,id` ổn định. Tổng quỹ không lẫn tổng trang |
| 96 | `POST /cashbook/vouchers`, `POST /cashbook/transfers`, hủy bằng action theo nguồn | UUID request, số nguyên dương dạng chuỗi, note/reason hữu hạn. Quỹ phải hoạt động, không tạo lệnh chi không đủ tiền, không nhận mã PT/PC do client nhập |
| 97 | `POST /bookings/{id}/deposits`, `POST /bookings/{id}/deposits/{entryId}/refund`; chuyển hóa đơn theo phiên bản phiếu | Xác nhận thực nhận/chi trả thủ công; cấn chỉ ở backend theo số có thể dùng trong cùng transaction, không tin số cọc do client gửi |
| 98 | Kiểm quyền, đối chiếu, hồi quy | Admin thiết lập/hủy tác động tiền. Staff deny-by-default, chỉ mở cấp quyền đã có quyết định. Không lộ số tài khoản đầy đủ ở bộ chọn hoặc màn danh sách phiếu |

Lỗi: 401 chưa đăng nhập; 403 thiếu quyền, Origin không hợp lệ; 404 ngoài phạm vi hoặc không có nguồn; 409 đối tượng đã đổi, hết số dư, nguồn không hợp lệ hoặc request ID trùng khác input; 422 dữ liệu sai. Dùng chuẩn Problem hiện có. Lệnh ghi kiểm Origin, không gửi token/mật khẩu ngân hàng. Bản ghi legacy không có snapshot phải hiển thị khác thông tin lịch sử đã xác minh.

## Tiêu chí nghiệm thu (kế hoạch, chưa chạy tại chặng 93)

- **CB93-01 · Migration:** thử PG mới và PG có phiếu POS + PC Phiếu nhập. Số bản ghi, tổng signed, mã, FK không đổi; down được khi chưa có dữ liệu mới, bị chặn khi có.
- **CB93-02 · Tài khoản:** số 0 đầu được giữ, chặn trùng cặp ngân hàng/số khi lưu đồng thời, phiên bản lỗi không ghi. Ngừng hoạt động khi còn dư bị chặn; quỹ ngừng không chọn được nhưng vẫn ở lịch sử; tạo tài khoản không sinh phiếu.
- **CB93-03 · Danh sách:** dữ liệu thật (không sample), mã literal, ngày Việt Nam hai phía nửa đêm, phân trang ổn định; số 18 chữ số không mất chính xác; thiếu quyền, truy cập bằng ID và lộ PII đều kiểm.
- **CB93-04 · Ghi/hủy:** chi thiếu quỹ bị từ chối; gửi lặp không nhân đôi; lệnh đồng thời không chi quá số dư. Phiếu gốc bất biến; chỉ Admin được hủy và bắt buộc lý do; nguồn POS/nhập không hủy trực tiếp.
- **CB93-05 · Chuyển quỹ:** hai vế đối dấu hoặc không vế nào; kiểm tổng quỹ, lỗi chen giữa, gửi lặp và đảo cả cặp. Không sinh doanh thu hoặc trả nợ khi chuyển nội bộ.
- **CB93-06 · Cọc qua ngày:** ngày 1 thu 100.000₫, ngày 2 hóa đơn 350.000₫ chỉ thu mới 250.000₫; tổng tăng 350.000₫, không phải 450.000₫. Kiểm đúng UUID/giá snapshot, mỗi ngày đúng tiền, kho chỉ trừ khi lập hóa đơn.
- **CB93-07 · Hoàn và cấn cạnh tranh:** chạy hai lệnh dùng chung khoản cọc; không cho cùng tiêu một phần, tiền còn lại không âm. Kiểm gửi lại, đổi payload, lỗi sau trừ kho, phiếu có cọc không bị hủy bằng luồng cũ. Hoàn 40.000₫ rồi 60.000₫ từ PT 100.000₫ phải về 0.
- **CB93-08 · Biên tích hợp:** đóng nháp/phiếu mở không cọc không ghi tiền. COD dự kiến, điều chỉnh công nợ, đổi bank metadata và thao tác Sổ quỹ không tự thay tồn. Không cấp quyền Staff ngoài phạm vi; thu hồi quyền trên cùng phiên lập tức. Origin, POS giao hàng/COD và dữ liệu thật cần đợt riêng.

Nguồn: [CASH-001](../../../docs-spec/02-screen-specs/so-quy/SCR-CASH-001.md), [AC/TC](../../../docs-spec/06-testing/so-quy/cashbook-ac-tc.md), [SETTINGS-CASH](../../../docs-spec/02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md), [BR-CASH](../../../docs-spec/04-business-rules/cashbook-rules.md).
