# Chặng 122 · Nhân viên (EMP-001): bàn giao kiểm thử

**Phạm vi:** chặng 117–122. Tài liệu kỹ thuật và nghiệm thu thử, không phải nghiệm thu chủ shop hoặc phê duyệt triển khai.

## Đã triển khai

- 118: danh sách Admin đọc bảng `employees` thay cho màn mẫu, gồm accountless, tìm không dấu theo mã/tên/điện thoại/username, lọc role/status, 10/20/50/100 dòng, chi tiết và tùy chọn cột lưu riêng theo tài khoản. Chỉ detail hoặc cột được yêu cầu mới nhận các trường cá nhân bổ sung. Không có HR hay thao tác xóa hồ sơ.
- 119: hồ sơ độc lập, mã NV theo counter cùng transaction, mã cũ không cấp lại, giữ UUID, version chống ghi đè, request ID chống tạo trùng; ảnh private một tệp JPG/PNG/WebP tối đa 2 MiB, kiểm nội dung và MIME. Không backfill metadata hoặc mã cho hồ sơ cũ chưa đối soát.
- 120: dùng lại Store/Keycloak và ma trận Staff; tài khoản Staff mới không có quyền, mật khẩu tạm 15–128 ký tự. Reset khóa local và xóa phiên trước khi gọi Keycloak; nếu bất thành tài khoản vẫn bị chặn, Admin có thể reset lại. Luồng đăng nhập bắt đầu trước lần thu hồi không được cấp phiên mới. Tài khoản cá nhân chuyển tới Account Console của realm đã cấu hình, không mở trang chính sách bảo mật.
- 121: ngừng hồ sơ khóa Staff, xóa phiên Store, đồng bộ disable/logout Keycloak; lỗi sync ghi audit, giữ khóa local, lặp đúng request không lặp tác động; yêu cầu cũ không ghi đè phiên bản mới. Kích hoạt lại hồ sơ không mở login tự động, Admin xem lại quyền và mở tài khoản riêng. Chủ shop được bảo vệ.
- 122: [kiểm thử PostgreSQL/API](../../../tests/integration/employee-workflow.test.ts), [Chromium và Keycloak riêng](../../../tests/e2e/employee-workflow.spec.ts), [runner cô lập](../../../tests/fixtures/run-employee-e2e.mjs). CI có workflow kiểm chứng riêng; không ghi mật khẩu hoặc giữ trace/screenshot/video của luồng reset.

## Bằng chứng và phần giữ mở

- 62 unit test, lint, typecheck, OpenAPI/client và build đã chạy. PostgreSQL 18/ICU: lượt hồi quy song song đạt 279 ca, còn một suite Kiểm kho không khởi tạo được khi chạy các migration đồng thời và một ca dự án đã skip. Kiểm lại riêng 25/25 ca Nhân viên, tài khoản/quyền và Kiểm kho đạt; không coi lần chạy song song là xanh toàn bộ.
- Chromium + Keycloak 26.8.2 riêng: **1/1**. Tạo hồ sơ từ UI, cấp Staff, mật khẩu tạm không cấp phiên trước khi đổi, Staff không đọc directory, Account Console dùng đúng realm, reset thu hồi phiên rồi bắt buộc đổi lại; ngừng chặn phiên và đăng nhập sau đó, kích hoạt hồ sơ vẫn để account khóa. Kiểm ở 768 px, không có tràn ngang.
- Ca 01–14, 16, 18–23, 26–28, 32–33, 35–36, 38 có bằng chứng trực tiếp hoặc hồi quy theo [checklist 117](stage-117-employee-foundation.md). Kiểm avatar bằng storage adapter thử; chưa xác nhận vòng đời dọn object lỗi trên S3 môi trường thật. Không đánh dấu mọi ca đã đạt chỉ vì có code hoặc test ở chặng 61–63.
- Ca 15: luồng Account Console và quyền self có tuyến vào; kiểm buộc đổi mật khẩu trước khi cấp phiên. Việc chủ shop duyệt trải nghiệm tự đổi mật khẩu khi đang đăng nhập vẫn để mở.
- Ca 17: realm thử bật bảo vệ đăng nhập sai; chưa nghiệm thu ngưỡng và không mở cấu hình bảo mật. Ca 24–25 có hồi quy RBAC hiện hữu; các bề mặt báo cáo/export chưa mở không được tính đã nghiệm thu.
- Ca 29–31, 34, 37: kiểm không đổi UUID và không viết lại dữ liệu cũ trong luồng hồ sơ; chưa mở picker Employee ID cho các chứng từ chưa chuyển nguồn, chưa nghiệm thu đầy đủ người bán/assignee, lọc lịch sử, báo cáo nhân viên hay ca có vận đơn và công nợ cũ. Không thêm tích hợp chéo mới ở chặng này.
- BE-19/FE-17 đủ bàn giao phần danh sách, hồ sơ và vòng đời tài khoản đã triển khai nhưng còn các ca được giữ mở; không tự đóng API-04/TEST-04 hoặc đánh dấu Schedule nghiệm thu.

## Trước triển khai (không thực hiện ở đây)

1. Kiểm tra chủ shop duy nhất, liên kết nhân viên–tài khoản theo UUID và mã NV đã dùng. Đối soát số cuối KiotViet trước cấp mã thật; không sửa chứng từ lịch sử hay FK tham chiếu tài khoản cũ.
2. Realm cần client dịch vụ riêng cho cấp/khóa/reset, scope `kc-admin-api`, quyền quản lý người dùng tối thiểu, TLS thật, bảo vệ đăng nhập sai và chính sách tối thiểu 15 ký tự. Kiểm cấu hình User Profile để **họ/tên/email ở Keycloak không bắt buộc đối với Staff chỉ có username**; dữ liệu hồ sơ Store không tự đẩy sang Keycloak. Bắt buộc đổi mật khẩu tạm vẫn bật. Kiểm Account Console dùng chính danh tính đang đăng nhập.
3. Chỉ dùng S3 private, xác nhận chính sách dọn ảnh tạm/orphan. Có thể còn object private nếu mất kết nối đúng lúc commit (ưu tiên không xóa một ảnh có thể đã được liên kết). Với Keycloak lỗi khi tạo/reset/khóa, đối soát tài khoản và audit; không gắn nhầm tài khoản có sẵn, không lặp lệnh đổi credentials mù, không bỏ khóa khi chưa xác minh.
4. Migrations 060–063 là bổ sung; rollback có guard với dữ liệu hồ sơ, cột, hoạt động login và lệnh trạng thái đã ghi. Không chạy down trên dữ liệu thật như cách vượt guard. Không merge, deploy, chỉnh realm thật hoặc chạy migration thật trong công việc này.
