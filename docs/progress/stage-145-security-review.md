# Chặng 145 · Rà soát bảo mật và phân quyền (SEC-01, bổ sung SEC-02)

Ngày 22/12/2026 · Mốc mã ứng dụng `f27458a`, nhánh `feature/store-platform-readiness`. Theo ADR 0004 và 0014, chỉ Admin thấy giá vốn/lợi nhuận, Staff deny-by-default, quyền có hiệu lực trên request tiếp theo. Rà soát không sửa phát hiện hay thay đổi nghiệp vụ trong đợt này.

**Kết luận: CHƯA ĐƯỢC DEPLOY.** Không phát hiện Blocker đã tái hiện trong phạm vi thử cục bộ. Có 3 Major cần duyệt và 1 Minor; còn các cổng xác minh staging/IdP thật/bucket riêng tư. Không đóng SEC-01 hoặc sửa tình trạng SEC-02 đã nghiệm thu trước đó.

## 1. Kết quả kiểm chứng

| Hạng mục | Bằng chứng |
|---|---|
| Toàn bộ route | [Ma trận 211 cặp method/path](stage-145-route-matrix.md) khớp OpenAPI và Fastify ở chế độ fixture và production mô phỏng. 4 công khai, 3 phiên, 97 Admin, 107 theo quyền. HEAD tự sinh không tính. |
| 401 / 403 | 207/207 route cần phiên trả 401 cho thiếu/phiên hết hạn; 204/204 route nghiệp vụ chặn Staff không quyền. 97/97 route Admin-only còn chặn Staff có toàn bộ mã quyền trong DB thử. |
| Origin / feature flag | 114/114 lệnh không phải GET chặn Origin sai kể cả Admin; 79/79 route đang tắt trả 404 cho Admin ở production mô phỏng. Không bật thêm nghiệp vụ. |
| OIDC / PKCE | Test IdP mô phỏng loopback: redirect S256, hash state, nonce, TTL 10 phút, cookie HttpOnly/Secure/SameSite=Lax, callback sai state và replay bị từ chối. Đọc mã xác nhận code grant yêu cầu expectedNonce, expectedState, PKCE, user active, login_not_before; chưa chạy login thành công với Keycloak thật trong chặng này. |
| Phiên và quyền | Cookie phiên hash trong DB, thời hạn 8 giờ; vai trò/quyền/active đọc lại mỗi request. Test quyền thu hồi ngay, khóa tài khoản và reset mật khẩu fail-closed, không cho thao tác trên chủ shop. UI test mock API: URL trực tiếp, phiên hết hạn, bỏ cache khi phạm vi quyền thay đổi, màn bị khóa khi không xác minh được phiên. |
| Dữ liệu nhạy cảm | Kiểm lại giá vốn thẻ kho/giá vốn bình quân, phạm vi phiếu của mình/người khác, NCC và PII khách, báo cáo tiền và lợi nhuận, snapshot và xuất tệp. Báo cáo lọc owner trước tổng hợp; chi phí và lợi nhuận chỉ Admin. Đơn giá mua hợp lệ trên phiếu cho quyền nghiệp vụ không đồng nghĩa quyền đọc giá vốn bình quân. |
| PDF | Rà quyền và scope trước đọc S3, PDF phiếu trả có bản Staff riêng; renderer escape nội dung, JavaScript tắt, offline, service worker block. Test HTTP scope PDF và export đã đạt; test S3/branding lịch sử skip do chưa có storage fixture. |
| Upload ảnh | Giới hạn 2 MB, MIME JPG/PNG/WebP, kiểm byte và kích thước, ownership ảnh nháp, private object key; logo verify decode, product image trả CSP sandbox/nosniff. Test ảnh nhân viên và file import/export đã đạt. Xem Minor SEC145-04. |
| Cấu hình và log | Production yêu cầu HTTPS app/issuer, tách service client, kiểm cặp khóa S3; no-store/nosniff/no-referrer và lỗi chung không trả stack. Ảnh container chạy non-root. Chưa kiểm cấu hình proxy, TLS kết nối DB/S3, bucket policy, realm production hoặc secret manager thật. |

## 2. Phát hiện cần chủ shop duyệt

| ID | Mức độ | Bằng chứng, ảnh hưởng | Đề xuất |
|---|---|---|---|
| SEC145-01 | Major | `apps/server/src/modules/identity/session.ts:34-42,52-55,85-97`, `apps/server/src/bootstrap/worker.ts:27-37`. Login công khai ghi mỗi flow xuống DB trước redirect, chưa có giới hạn tần suất tại app và không có tác vụ dọn flow/session hết hạn. TTL ngăn sử dụng lại nhưng không xóa các flow bỏ dở hoặc session tự hết hạn. Có thể tích lũy bản ghi và tải DB; chưa biết reverse proxy có chặn tần suất hay không. | Giới hạn truy cập login ở edge/app (thận trọng với IP proxy), dọn flow/session hết hạn định kỳ theo index/lô giới hạn, log sự kiện giới hạn không ghi token. Thử rate limit bằng fixture tải thấp và kiểm không xóa phiên còn hiệu lực. |
| SEC145-02 | Major | `apps/server/src/modules/identity/session.ts:113-118`, `apps/web/src/app/App.tsx` Account.logout. Đăng xuất Store xóa session Store và cookie nhưng không kết thúc phiên SSO tại IdP. Nếu máy dùng chung và Keycloak vẫn giữ SSO thì việc bấm Đăng nhập có thể nhận lại tài khoản trước; chưa tái hiện trên realm production. | Chốt semantics đăng xuất toàn bộ hay chỉ Store; khuyến nghị logout IdP bằng OIDC RP-initiated logout (đích cố định, không open redirect), duy trì thu hồi Store ngay và xử lý lỗi IdP an toàn. Kiểm browser trên realm thử và thiết bị dùng chung. |
| SEC145-03 | Major | `infra/keycloak/mya-local-realm.json:4-21`, `apps/server/src/modules/identity/staff-accounts.ts:15-18`, `session.ts:101-107`. Store tạo/reset mật khẩu tối thiểu 15 ký tự, nhưng realm mẫu không khai báo passwordPolicy tương ứng; link tự quản lý tài khoản dẫn sang IdP, nơi chính sách Store không áp dụng. Chưa xác minh policy thực tế, MFA Admin, khôi phục tài khoản, logout SSO trên staging. | Đồng bộ chính sách Keycloak tối thiểu 15 ký tự khi chỉ dùng mật khẩu, quyết định MFA/khôi phục Admin và bảo vệ đăng nhập theo ADR/phạm vi đã chốt; chỉ sửa realm mẫu/fixture và tài liệu trước, không sửa realm thật. Test đổi mật khẩu tại account console và khóa/thu hồi với realm riêng. |
| SEC145-04 | Minor | `apps/server/src/modules/catalog/product-images.ts:14-16`, `apps/server/src/modules/identity/employee-avatar.ts:27-32`, `apps/server/src/platform/image-validation.ts:9-70`; logo có kiểm decode ở `store-logo.ts:24-42,65`. Ảnh sản phẩm/nhân viên mới kiểm cấu trúc và kích thước, chưa kiểm decode hoàn chỉnh như logo. Có thể lưu ảnh lỗi; hiện giới hạn MIME/byte/dimensions và CSP cho ảnh sản phẩm giảm rủi ro, chưa có bằng chứng thực thi mã hoặc lộ dữ liệu. | Dùng chung xác minh decode offline có deadline/giới hạn concurrency; cân nhắc chuẩn hóa ảnh và bỏ metadata theo phạm vi được duyệt, không chuyển đổi ảnh đã lưu. Thêm test ảnh hợp lệ và ảnh hỏng. |

### Cổng triển khai chưa kiểm chứng (không tính thêm phát hiện đã tái hiện)

- Không thấy cấu hình reverse proxy production được quản lý trong repo. `bootstrap/app.ts:76-79` có header cơ bản nhưng chưa có chứng cứ HSTS, CSP/anti-frame cho UI, TLS/forwarded-header trust và rate limit ở edge. `platform/config.ts:10,16,33-40` không ép TLS DB/S3. Cần xác nhận trên đúng staging trước khi deploy, gồm IAM least privilege, bucket private, TLS, audit log không bí mật. Không kết luận production đang thiếu các cấu hình này chỉ từ mã nguồn local.
- Keycloak thực tế, S3 private bucket, download/reprint theo chứng từ lịch sử chưa chạy lại end-to-end cùng staging trong chặng này. Không đưa dữ liệu thật hoặc thông tin nhạy cảm vào test.
- Không audit dependency trực tuyến hoặc pentest môi trường thật; không có quyền triển khai hoặc đọc bí mật. CI chưa được chạy từ nhánh này. OPS-03 vẫn mở.

## 3. Lệnh và kết quả

- `corepack pnpm exec vitest run tests/integration/stage-145-security.test.ts tests/integration/rbac.test.ts tests/integration/staff-permissions-http.test.ts tests/integration/staff-accounts.test.ts tests/integration/employee-workflow.test.ts tests/integration/store-branding.test.ts tests/integration/store-profile.test.ts tests/integration/invoice-pos.test.ts tests/integration/delivery-workspace.test.ts tests/integration/stocktake-files.test.ts tests/integration/customer-directory-http.test.ts tests/integration/purchase-return-export.test.ts tests/integration/supplier-export.test.ts --no-file-parallelism --testTimeout 120000 --hookTimeout 90000`: 81 pass/1 skip; sau bổ sung lớp Admin-only/production gate, riêng stage-145 4/4 đạt (82 ca integration phân biệt, 1 skip). Lệnh thử đầu tiên dùng script có cờ timeout trùng, CLI từ chối trước khi test; đã chuyển sang exec vitest.
- `corepack pnpm test:ui stage-145-security.spec.ts permissions.spec.ts platform-navigation.spec.ts staff-permission-matrix.spec.ts user-lifecycle.spec.ts stock-balance-cost.spec.ts`: 20/20 Chromium UI mock (bao gồm product-workflow-permissions do filter tên).
- `corepack pnpm test:unit`: 79/79. ESLint hai tệp test mới đạt. Không thay mã ứng dụng; build toàn dự án đã đạt ở chặng 144, chưa coi là đã chạy lại ở chặng 145.
- Chỉ dùng PostgreSQL 18 local DB `security145_test`, schema thử riêng; cấu hình production mô phỏng không kết nối endpoint thật.

## 4. Trạng thái

- [x] Phân loại 211 route, ma trận phủ 401/403/Origin và gate.
- [x] Rà cấp/thu hồi quyền, dữ liệu nhạy cảm, OIDC/phiên, PDF, upload và cấu hình source.
- [x] Rà UI khi thiếu quyền/hết phiên và truy cập URL trực tiếp.
- [x] Báo cáo Blocker/Major/Minor trước chỉnh sửa.
- [ ] Chủ shop duyệt phương án sửa SEC145-01 đến SEC145-04; thực hiện commit riêng sau khi duyệt.
- [ ] Kiểm chứng Keycloak, S3 và cổng staging trên môi trường được cấp phép; nghiệm thu SEC-01. SEC-02 giữ ngoại lệ kiểm tra bổ sung, không thay đổi quyết định nghiệm thu trước đây.


> Chủ shop duyệt cả 4 mục ngày 22/12/2026; xem [khắc phục chặng 145](stage-145-security-remediation.md). Kết quả review ban đầu được giữ nguyên làm mốc.
