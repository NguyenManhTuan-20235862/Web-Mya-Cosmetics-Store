# Thiết lập → Quản lý người dùng · Chặng 60–63

**Chủ shop đã nghiệm thu [chặng 60](stage-60-verification.md) ngày 18/12/2026.** Phạm vi chỉ đọc đạt 51/51 ca cục bộ, gồm hai lỗi điều hướng đã sửa. Chặng 61 đã kiểm 267/267 ca cục bộ, chờ nghiệm thu. Chặng 62–63 đã qua CI và merge vào `main` ngày 18/12/2026 qua [PR #10](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/10) (`cd26f95`). Chờ xác nhận nghiệm thu của chủ shop. Căn cứ ADR 0004, ADR 0015 và SCR-SETTINGS-USER-001.

## Nền đã có và điểm cần làm rõ

- PM-03, DB-05, BE-03 là nền đã nghiệm thu. Migration 014 giới hạn Admin đang hoạt động duy nhất, bảo vệ chủ shop, có bảng quyền theo tài khoản và khóa duy nhất trên liên kết `employees.user_id`; phiên đọc trạng thái và quyền từ DB ở từng yêu cầu.
- Migration 037 bổ sung tên đăng nhập ở users và điện thoại, email ở employees. Bản ghi cũ chưa đối soát vẫn hiển thị —. Chưa có nguồn thật cho sinh nhật, địa chỉ và ghi chú. Không dùng dữ liệu từ màn Nhân viên xem thử.
- Không quản lý theo chi nhánh, không có vai trò tùy chỉnh, chỉ một Admin chủ shop; Staff mới không có quyền và phải liên kết một hồ sơ nhân viên bằng ID nội bộ. Ẩn chọn nhiều và khung giờ truy cập ở cả UI lẫn API.

## Chặng 60 · Chỉ đọc thông tin tài khoản

- [x] **Backend.** Danh sách và chi tiết chỉ dành cho Admin. Đề xuất `GET /api/v1/users` và `GET /api/v1/users/{id}` (hợp đồng chốt trước khi lập trình). Danh sách phân trang ổn định, tìm tên có/không dấu; tìm tên đăng nhập/điện thoại/email nếu có nguồn đã lưu; lọc vai trò và trạng thái, mặc định đang hoạt động. Detail hiển thị liên kết hồ sơ theo ID, có trạng thái rõ cho dữ liệu cũ thiếu liên kết, không ghi thay đổi tài khoản. Trả về đúng trường cần hiển thị; không trả thông tin xác thực hay ID nội bộ của Keycloak. Chưa mở API cấp quyền hoặc audit biến động trong chặng chỉ đọc này.
- [x] **Giao diện.** Mở từ Thiết lập → Quản lý người dùng. Tab mặc định Tài khoản người dùng; tab vai trò chỉ giải thích Admin/Staff. Năm cột mặc định theo đặc tả, hiển thị thiếu dữ liệu bằng `—`; nhãn Tôi, trạng thái, chi tiết tài khoản, tìm kiếm, bộ lọc và nút Đặt lại về Đang hoạt động. Đóng bộ lọc không xóa điều kiện. Chỉ cấu hình cột bổ sung có nguồn dữ liệu, giữ ít nhất một cột nếu bật cấu hình. Không hiện nút thao tác chưa hoạt động.
- [x] **Hợp đồng và nghiệm thu.** Đối chiếu ADR và bộ dữ liệu thử, chốt OpenAPI và hợp đồng lỗi, sinh lại typed client, ghép UI/API, kiểm tải/rỗng/lỗi, mobile và deep link. Admin thấy đúng dữ liệu, Staff và phiên chưa đăng nhập bị chặn tại API; Staff không có menu/route. Kiểm mức tối thiểu dữ liệu trả về, các bộ lọc và mock không lọt vào màn thật. Chỉ ghi kết quả đã chạy local.

## Chặng sau

- [ ] **61 · [Vòng đời Staff](stage-61-verification.md)** · Chờ chủ shop nghiệm thu.
  - [x] Tạo Staff với hồ sơ mới hoặc hồ sơ có sẵn, kiểm trùng tên, không tự cấp quyền.
  - [x] Sửa tên và thông tin liên hệ, đặt mật khẩu tạm, khóa và kích hoạt lại.
  - [x] Bảo vệ chủ shop, thu hồi phiên, ghi lịch sử và khóa Store khi hồ sơ nghỉ việc.
  - [ ] Đồng bộ các trường bổ sung khi có hồ sơ Nhân viên đầy đủ. Chưa thay đổi realm thật.
- [x] **[62 · Quyền theo module](stage-62-implementation.md).** Admin cấu hình quyền cá nhân và phạm vi của mình/của người khác; không tự cấp quyền, không mở tính năng ngoài phạm vi. Backend áp dụng thay đổi ngay cả với phiên đang mở.
- [x] **[63 · Hồi quy phân quyền](stage-63-verification.md).** Admin cấp rồi thu hồi quyền trên cùng phiên Staff. API chặn ngay, giao diện gỡ dữ liệu khi làm mới phiên, nhật ký ghi đủ hai lần. Lỗi 503 giữ nháp, hết phiên 401 gỡ form. CI đã chạy E2E riêng trên DB trống.
- [ ] **Chủ shop nghiệm thu 62–63.** Mở hai phiên Admin và Staff, cấp quyền xem danh mục rồi thu hồi. Kiểm tra Staff mất quyền xem hàng sau khi phiên làm mới và Admin vẫn xem được.
