# Chặng 100–104 · Bàn giao thử Hóa đơn & POS

Nền `main` tại `fb135ee`. Chỉ Admin, Vite DEV và máy chủ với `LOCAL_POS_FIXTURE=1`, `NODE_ENV=test`, PostgreSQL loopback tên `*_test`. Không có thay đổi lịch sử, dữ liệu cửa hàng hay Origin; không triển khai production.

| Chặng | Đã làm | Ranh giới |
| --- | --- | --- |
| 100 | Danh sách/chi tiết từ hóa đơn đã ghi nhận; tìm mã hóa đơn, Phiếu đặt, khách, SKU; khoảng ngày Việt Nam 00:00, phân trang ổn định, tên/mã/giá từ bản chụp lúc ghi nhận. API chỉ Admin, no-store, không trả điện thoại/địa chỉ khách. | Chưa có hóa đơn giao hàng; chưa mở bộ lọc/tổng theo nguồn vận đơn, người bán hoặc báo cáo. |
| 101 | Bán nhanh/thường tại quầy, F3/F4, chọn SKU và đơn vị được bán, xem tồn cơ bản, khách lẻ hoặc khách đang hoạt động, giá chung/bảng phụ có hiệu lực. | Giỏ chỉ trong phiên đang mở. Đổi kho/bảng giá hỏi trước khi xóa dòng để chọn giá lại, chưa có bản xem trước chênh lệch giá. Không mở SKU mới, giá thủ công, giảm giá dòng/tổng, giỏ nhiều tab hoặc bán giao hàng. |
| 102 | Tiền mặt, chuyển khoản đã nhận do người dùng xác nhận, kết hợp hai phương thức và tính tiền thối. Mỗi khoản thu dương ghi một PT trực tiếp vào tài khoản phù hợp. Luồng chuyển Phiếu đặt hiện có cấn cọc theo cùng quỹ ở luồng Phiếu đặt; không đếm lại cọc. | Không tích hợp ngân hàng, không tạo chuyển khoản, COD, Origin hay cọc chuyển khoản. Chưa gộp checkout nhiều phương thức với luồng chuyển Phiếu đặt. |
| 103 | Chỉ ghi khoản phải thu khi có khách cụ thể, còn thiếu tiền và Admin xác nhận. Phiếu thu chỉ bằng số thực thu. In K80/A4 từ hóa đơn đã lưu; tên/địa chỉ/điện thoại cửa hàng chụp lúc lập, hóa đơn cũ không có bản chụp dùng tiêu đề cố định. | Không có thu nợ về sau, số dư mở đầu, tổng số dư khách, hoàn tiền hoặc e-invoice. Mẫu in thử không gồm logo/tùy chỉnh mẫu; máy in thật chưa kiểm. |
| 104 | Kiểm tra quyền, khóa và gửi lại, từ chối quỹ/giá/khách không hợp lệ, rollback tiền/tồn/công nợ, đối soát Sổ quỹ và liên kết chứng từ tồn. | Chưa nghiệm thu cửa hàng; BE-15/FE-13/BE-40 và kết nối công nợ chưa đóng production. |

## Tiền và kiểm toán

- Migration 053 chuyển sang ràng buộc mỗi tài khoản nhận tối đa một PT/hóa đơn, giữ FK và bản ghi cũ. Migration 054 thêm khoản phải thu theo hóa đơn và snapshot tiêu đề in. Cả hai chặn rollback khi đã có dữ liệu mới cần giữ.
- Server chốt giá/đơn vị/khách/tồn lại trong transaction. Khi mất phản hồi, nút thử lại dùng đúng yêu cầu và khóa cũ trong màn hiện tại. Gửi cùng khóa nhưng nội dung khác bị từ chối. Nếu reload sau yêu cầu chưa rõ kết quả, tra danh sách Hóa đơn trước khi tạo giao dịch khác.
- Đối soát: tổng hóa đơn = PT thực nhận + cọc đã phân bổ + khoản phải thu; tiền thối không ghi PT/PC riêng. Sổ kho chỉ gắn nguồn khi tổng đối chiếu khớp; không gắn một mã PT đại diện nếu có nhiều PT.
- Luồng trả hàng tiền mặt cũ không được dùng để hoàn hóa đơn POS mới có cấu trúc thanh toán khác. Không cho sửa trực tiếp tiền hoặc dòng hàng đã ghi nhận.

## Kiểm thử cục bộ

- Hồi quy đầy đủ PostgreSQL 18 với collation ICU, chạy tuần tự: 51 bộ/254 ca xanh. Sau đó chạy lại 9/9 ca riêng Hóa đơn & POS trước khi bàn giao, gồm thêm bảng giá hiệu lực và phân trang khi cùng timestamp.
- Chromium E2E: từ trang Hóa đơn sang POS, F3, chọn SKU, khách đưa 20.000 ₫ cho đơn 10.000 ₫, ghi quỹ đúng 10.000 ₫; mở bản lưu và xuất PDF tại hai chế độ K80/A4. Chưa dùng phần cứng in thật.
- 62 unit, ESLint phạm vi thay đổi, typecheck, build toàn workspace và OpenAPI/client sinh lại đều đạt. Build báo cảnh báo kích thước gói, không chặn.
- Không chạy migration ngoài DB thử.

## Hồi quy sau review chặng 104

- [x] B01. POS yêu cầu xác nhận lại thanh toán và khoản phải thu khi đổi khách, giỏ hàng, kho, bảng giá, số tiền hoặc tài khoản nhận. Khi gửi lại sau lỗi 503, POS giữ nguyên nội dung và mã yêu cầu.
- [x] B02. Mỗi dòng thanh toán gửi `expectedFactor`. Thiếu hệ số trả 422. Khi hệ số đổi từ 2 sang 6, máy chủ trả 409 `POS_FACTOR_CHANGED`, giữ nguyên tồn và không tạo hóa đơn. Chọn lại hệ số 6 mới xuất 6 đơn vị cơ bản.
- [x] M01. Thẻ kho và Sổ quỹ cùng kiểm tra tổng tiền, tài khoản và phương thức thu. Phiếu thu đủ tiền nhưng sai quỹ bị báo lệch và không được gắn vào dòng thẻ kho.
- [x] Bản ghép cục bộ đạt 62/62 ca đơn vị, 258/258 ca tích hợp PostgreSQL, 174/174 ca giao diện và một ca E2E bán tại quầy qua API rồi tạo PDF K80 và A4. Kiểm tra kiểu, lint và build đều đạt.
