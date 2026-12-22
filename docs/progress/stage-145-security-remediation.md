# Chặng 145 · Khắc phục bốn phát hiện bảo mật

Ngày 22/12/2026. Chủ shop đã duyệt cả 4 mục từ [báo cáo rà soát](stage-145-security-review.md). Phạm vi worktree `feature/store-platform-readiness`, chỉ code, cấu hình mẫu và test cục bộ; không chỉnh Keycloak thật, dữ liệu thật, triển khai hoặc thay đổi quyền nghiệp vụ.

## Thực hiện

| ID | Bản vá | Trạng thái |
|---|---|---|
| SEC145-01 (Major) | Giới hạn login trước discovery/insert: 30/60s/peer socket, 120/60s/API process, trả 429 với Retry-After, log một lần/cửa sổ không token. Worker xóa tối đa 500 flow và 500 session đã quá hạn/lượt dựa trên index, skip locked, giữ nguyên session còn hạn. Không migration mới. | Đã triển khai và kiểm local; cần edge limit chung và theo dõi staging. |
| SEC145-02 (Major) | POST logout giữ 204, xóa session hash/cookie Store và state cookie, trả header URL RP-initiated logout Keycloak cố định, UI xóa cache và chuyển hướng. Không nhận redirect từ request, không lưu/đưa ID token ra URL. `prompt=login` buộc xác thực lại kể cả SSO chưa kết thúc. | API, IdP mô phỏng và UI mock đạt; Keycloak có thể yêu cầu xác nhận, test realm thật riêng đã bổ sung cho CI. |
| SEC145-03 (Major) | Realm mẫu `length(15)`, URI logout chính xác, giữ S256 và chống brute-force; fixture CI cũng đăng ký URI logout. Store đã kiểm min 15 từ trước. | Kiểm hợp đồng realm mẫu và Store đạt; policy trên realm đang tồn tại phải được áp dụng và nghiệm thu riêng tại staging. |
| SEC145-04 (Minor) | Dùng chung kiểm decode Chromium offline với `createImageBitmap`, giới hạn 2 lượt, launch deadline 8s/decode deadline 4s, 2 MiB và tối đa 8192 × 8192/32 triệu pixel. Trước đó Image.decode có thể đọc PNG hỏng thành ảnh trống; test tái hiện và đổi phương pháp. Kiểm trước ghi DB/bucket, giữ ảnh cũ nếu lỗi. Không tái mã hóa, không chuyển ảnh đã lưu. | PNG lỗi bị từ chối trước lưu; PNG/JPEG/WebP hợp lệ đạt; concurrency 503/retry đạt. |

## Bằng chứng kiểm thử

- Tái hiện RED trước bản vá: login không giới hạn, không prompt login, logout thiếu URL, ảnh PNG lỗi được lưu ở sản phẩm/nhân viên. Lượt thử decoder đầu tiên vẫn chấp nhận PNG hỏng; kiểm riêng Chromium offline cho thấy createImageBitmap từ chối chính mẫu đó. Sau đổi decoder, các ca này đạt.
- `corepack pnpm exec vitest run tests/integration/stage-145-security.test.ts tests/integration/employee-workflow.test.ts tests/integration/rbac.test.ts tests/integration/staff-accounts.test.ts tests/integration/staff-permissions-http.test.ts tests/integration/store-profile.test.ts tests/integration/store-branding.test.ts --no-file-parallelism --testTimeout 120000 --hookTimeout 90000`: 36 pass, 1 skip (S3/branding).
- `corepack pnpm exec vitest run tests/integration/image-decode.test.ts --no-file-parallelism --testTimeout 60000`: 1 pass, bao gồm ảnh JPEG/WebP được sinh thực tại local, PNG lỗi/đúng và quá concurrency.
- 211 route kiểm lại nguyên ma trận. 207 route cần phiên, 204 route nghiệp vụ, 97 Admin-only, 114 Origin, 79 gate production đều đạt như baseline; không thêm route vật lý.
- `corepack pnpm test:ui stage-145-security.spec.ts platform-navigation.spec.ts product-list-columns.spec.ts user-lifecycle.spec.ts permissions.spec.ts`: 19 pass. Mô phỏng IdP bằng Playwright route không gửi Internet; phiên Store bị thu hồi và chuyển URL theo header. Một số test mock cũ không mock ảnh phụ, proxy trả lỗi kết nối backend nhưng các assertion đạt.
- Unit toàn bộ: lượt đầu 81 pass, 1 timeout AST 5s khi Windows đang chịu tải; chạy lại mặc định sau khi UI/integration kết thúc đạt 82/82. Lint, typecheck, build đều đạt; cảnh báo bundle >500 kB đã có trước đó. Tổng kiểm tra cuối: 37 integration pass/1 skip, 82 unit, 19 UI.
- Sinh client từ OpenAPI (thêm 429 login và header logout), không sửa tay. Các test chỉ chạy DB local hậu tố `_test`, schema riêng.

## Còn mở trước staging/go-live

- Docker Linux engine tại máy local chưa chạy. Không chỉnh hệ thống/dữ liệu thật để dựng Keycloak hay S3; không báo E2E Keycloak/S3 thật đã đạt. Bài E2E employee riêng đã mở rộng ca đổi mật khẩu yếu và logout xác nhận, kiểm IdP không tự SSO lại kể cả khi bỏ prompt trong test. Chạy trên disposable realm Keycloak khi CI/staging sẵn sàng.
- Xác nhận policy realm hiện hữu, redirect URL, MFA/khôi phục Admin, edge rate limit, TLS/IAM/bucket riêng, header production; cấu hình theo [runbook](../runbooks/local-and-release.md). Keycloak RP-initiated logout theo [Keycloak Server Administration Guide](https://www.keycloak.org/docs/latest/server_admin/index.html) và không yêu cầu lưu ID token nếu chấp nhận bước xác nhận IdP.
- Phân biệt bản vá kỹ thuật cục bộ với nghiệm thu chủ shop. Chưa deploy, chưa push/PR, chưa kết luận SEC-01 đủ điều kiện production. Chặng 146–147 chưa nằm trong lượt này.
