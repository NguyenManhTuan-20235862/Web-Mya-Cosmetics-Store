# Chặng 61 · Quản lý tài khoản Staff · 18/12/2026

**CHƯA ĐƯỢC DEPLOY.** Đã kiểm 267/267 ca cục bộ, chờ nghiệm thu. Mốc Git trước khi làm chặng 61 là d4f095d.

## Lệnh và kết quả ngày 18/12/2026

- Đọc mã và kiểm thay đổi bằng Get-Content, rg, git status, git diff --check và rà khoảng trắng tệp mới. pnpm run api:generate, lint, typecheck, build đạt. Vite cảnh báo dung lượng gói.
- pnpm run test:unit đạt 40/40. initdb, pg_ctl và createdb tạo PostgreSQL riêng. Vitest chạy tests/integration với ba tiến trình đạt 211/211, kể cả kiểm lùi migration 037 khi trống và từ chối lùi khi có dữ liệu.
- Playwright với playwright.ui.config.ts chạy user-lifecycle và goods-settings. Lượt đầu 9/11. Đã sửa bộ chọn nhân viên và dữ liệu thử Kiểm kho thiếu danh sách người tạo. Chạy lại đạt 11/11.
- docker desktop start, docker run --pull never và kiểm bằng Node trên Keycloak 26.8.2 tạm. Cổng thử đầu bị chặn, chuyển sang cổng 58080 trên máy. Client thử ban đầu thiếu kc-admin-api trả 401. Thêm phạm vi này và kiểm lại thành công tạo, trùng tên, yêu cầu đổi mật khẩu, khóa, kích hoạt, đặt lại mật khẩu và xóa tài khoản thử.
- Vite build và Playwright với cấu hình thử riêng trên cổng 5197 đạt 5/5. Gồm [bốn ca đọc và điều hướng](../../../tests/e2e/user-settings.spec.ts) và [một ca vòng đời Staff](../../../tests/e2e/staff-lifecycle.spec.ts). Ca ghi chỉ chạy với MYA_STAGE61_DISPOSABLE=1, phiên Admin thử, DB và realm dùng một lần. Tắt trace khi kiểm mật khẩu. Đã dừng PostgreSQL và Keycloak thử.

## Phạm vi

[Checklist](user-management-implementation-plan.md) · [Giao diện](../../../apps/web/src/features/users/StaffAction.tsx) · [Máy chủ](../../../apps/server/src/modules/identity/staff-accounts.ts) · [Keycloak](../../../apps/server/src/modules/identity/staff-provider.ts)

Admin tạo Staff từ một hồ sơ đang hoạt động chưa có tài khoản hoặc tạo hồ sơ tối thiểu cùng lúc. Tên đăng nhập từ 3 đến 64 ký tự, gồm chữ không dấu, chữ số, dấu chấm, gạch dưới và gạch ngang. Không phân biệt hoa thường. Không sửa tên đăng nhập trên tài khoản đã tạo. Mật khẩu tạm từ 8 đến 128 ký tự, còn chịu chính sách Keycloak. Staff mới không có quyền nghiệp vụ. Không cho sửa, khóa hay đặt mật khẩu chủ shop qua API Staff.

## Cấu hình và khôi phục

1. Sao lưu và kiểm thử [migration 037](../../../apps/server/migrations/037-staff-accounts.ts) trước khi cập nhật server và web. Bản ghi cũ có thể chưa có tên đăng nhập, điện thoại hoặc email. Không tự gán tài khoản theo tên.
2. Dùng client dịch vụ riêng trong realm của OIDC_ISSUER với client credentials, quyền quản lý người dùng cần thiết và client scope mặc định kc-admin-api. Realm thử trên Keycloak 26.8.2 dùng manage-users và view-users của realm-management. Không cấp các quyền này cho tài khoản Staff hay client đăng nhập. Xem [hướng dẫn nâng cấp Keycloak](https://www.keycloak.org/docs/26.8.2/upgrading/).
3. Truyền STAFF_CLIENT_ID và STAFF_CLIENT_SECRET qua môi trường server. Không lưu khóa trong Git. Không ghi nội dung yêu cầu đặt mật khẩu vào nhật ký, bản ghi trình duyệt hoặc công cụ giám sát. Khi thiếu client, các lệnh cần Keycloak không thể hoàn tất. Nếu đồng bộ khóa thất bại, Store vẫn thu hồi phiên và giữ tài khoản bị khóa. Kiểm tra lịch sử staff.disable_sync_failed và thử lại lệnh khóa.
4. Nếu cần quay lại, dừng thao tác ghi, đối soát ID tài khoản ở cả hai nơi và giữ dữ liệu. Migration down từ chối xóa cột đã có dữ liệu. Không tự động xóa tài khoản bên Keycloak khi kết quả giao dịch chưa rõ. Nếu tạo xong trên Keycloak nhưng mất phản hồi hoặc lỗi lúc commit, phải đối soát trước lần thử tiếp theo.

## Giới hạn nghiệm thu

- Chưa bật trên realm thật. Chưa kiểm đăng nhập tương tác của nhân viên sau khi nhập mật khẩu tạm. Đã kiểm Keycloak trả yêu cầu UPDATE_PASSWORD khi tạo và đặt lại mật khẩu.
- Hồ sơ nhân viên hiện có tên, điện thoại và email. Các trường bổ sung và giao diện Nhân viên đầy đủ chưa có nguồn thật. Khi đánh dấu nhân viên nghỉ trong DB, Store khóa tài khoản và thu hồi phiên. Thao tác này không tự gọi Keycloak. Kích hoạt lại hồ sơ không tự bật tài khoản.
- Quyền chi tiết thuộc chặng 62. Chưa kiểm triển khai, phụ thuộc qua mạng, sự cố mạng tại mọi ranh giới giao dịch hoặc đối soát dữ liệu thật.
