# Chặng 60 · Thiết lập → Quản lý người dùng

**Hoàn thành phạm vi chỉ đọc trên bản local. Chưa deploy.** Không sửa dữ liệu thật, không thêm migration, không gọi Keycloak.

## Kết quả

- BE-30 phần danh sách/chi tiết: `GET /api/v1/users` và `GET /api/v1/users/{id}` kiểm quyền Admin thực tại máy chủ. Không có API ghi mới. Danh sách mặc định chỉ tài khoản đang hoạt động, hỗ trợ ba trạng thái, hai vai trò, phân trang ổn định và tìm tên tài khoản/tên nhân viên có hoặc không dấu. Chi tiết dùng liên kết bằng ID nội bộ, không trộn trạng thái tài khoản và hồ sơ, không trả dữ liệu xác thực.
- FE-27 phần chỉ đọc: mở từ Thiết lập, tab Tài khoản người dùng và tab thông tin vai trò, năm cột theo đặc tả, nhãn Tôi, bộ lọc đóng/mở không mất điều kiện, đặt lại về Đang hoạt động và chi tiết mở được từ URL. Staff không có mục Thiết lập hoặc màn này. Không hiện thao tác chọn nhiều, giờ truy cập, tạo, khóa hay cấp quyền.
- Kho chưa có nguồn thật cho tên đăng nhập, điện thoại, email. API trả null, giao diện hiện dấu `—`, không tìm theo các trường chưa có dữ liệu; chưa mở cấu hình cột bổ sung chưa có nguồn. Hồ sơ thiếu liên kết được chỉ rõ, không tạo thay.
- Giữ nguyên các quyết định một Admin chủ shop, Staff mới không có quyền và một hồ sơ nhân viên tối đa một tài khoản. Chặng 60 không can thiệp các bản ghi tài khoản/phiên/quyền và không phát sinh audit thay đổi.

## Kiểm thử

- **4/4** Vitest HTTP/Fastify với PostgreSQL thử riêng: Admin/Staff/phiên thiếu hoặc ngừng; hợp đồng trường dữ liệu tối thiểu, no-store, liên kết và trạng thái; tên tiếng Việt, wildcard theo nghĩa thông thường, lọc và validate; phân trang tie-break và không ghi audit. Xác minh router không có POST/PATCH. Tầng xử lý ngoại lệ dùng chung hiện trả 500 cho tuyến chưa đăng ký ở một số trường hợp; không sửa tầng dùng chung trong chặng này. GET chi tiết không tìm thấy tài khoản trả đúng 404.
- **4/4** ca Chromium trên bản dựng Vite kết nối API và PostgreSQL thử riêng đạt. Admin mở từ menu, lọc, tìm, xem chi tiết trên điện thoại, tải lại và nhấn Escape để trả tiêu điểm. Staff không mở được trang và nhận 403 ở API. Hai ca điều hướng bổ sung được ghi bên dưới.
- Tạo client từ OpenAPI; TypeScript web/server/API client, ESLint phạm vi đổi và build Vite đạt. Build có cảnh báo dung lượng gói hiện hữu.
- Không nghiệm thu vòng đời tài khoản, Keycloak, ma trận quyền hoặc thu hồi phiên; các việc này thuộc Chặng 61–63.

## Hồi quy sau sửa ngày 18/12/2026

- [x] [Quay lại và Tiến](../../../tests/e2e/user-settings.spec.ts#L47) khôi phục từ khóa cùng kết quả đã lọc. [Ô tìm kiếm](../../../apps/web/src/features/users/UserSettings.tsx#L74) đồng bộ lại khi từ khóa trên URL thay đổi.
- [x] [Đóng chi tiết](../../../tests/e2e/user-settings.spec.ts#L66) trả tiêu điểm về tài khoản và không lặp trang danh sách khi Quay lại. [Liên kết trực tiếp](../../../apps/web/src/features/users/UserSettings.tsx#L192) đóng về danh sách ngay cả khi trang trước nằm ngoài Quản lý người dùng.
- Get-Content, rg, git status và git diff --check để rà tệp, nơi gọi và khoảng trắng. pnpm run lint, typecheck, build và test:unit đạt, gồm 37/37 ca đơn vị. Vite còn cảnh báo dung lượng gói.
- initdb, pg_ctl và createdb tạo PostgreSQL riêng trên máy. Vitest chạy user-directory, account-permissions và rbac đạt 9/9. Vite build và Playwright chạy user-settings đạt 4/4. Đã dừng PostgreSQL thử. Chạy lại ca Playwright mô phỏng từng phát hiện hai lỗi đạt 1/1.
- Chủ shop đã nghiệm thu phần chỉ đọc ngày 18/12/2026. Chưa kiểm môi trường triển khai, chưa chạy toàn bộ hồi quy Store hoặc kiểm phụ thuộc qua mạng.
