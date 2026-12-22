# Chặng 5 · Phân quyền Store · 16/12/2026

## Kết luận

**CHƯA ĐƯỢC DEPLOY**. Bản ghép cục bộ đạt 222/222 ca. Chưa có kết quả CI, kiểm tra phụ thuộc qua mạng, bản dựng triển khai và diễn tập trên staging. Chưa thay đổi dữ liệu shop.

| Việc | Kết quả |
|---|---|
| BE-02, DB-04 | Chủ shop đã nghiệm thu chặng 4 |
| DB-05 | [Migration 014](../../../apps/server/migrations/014-account-permissions.ts) giữ một Admin, chặn xóa, hạ quyền hoặc khóa chủ shop. Ba vai trò cũ thành Staff không có quyền. Nhân viên có thể chưa liên kết tài khoản |
| BE-03, API-02 | [Phiên](../../../apps/server/src/modules/identity/session.ts) đọc lại quyền từ Store cho từng yêu cầu. API-02 còn hợp đồng danh mục và thẻ kho đa nguồn |
| SEC-02 | [Ma trận](../../../tests/integration/rbac.test.ts#L97) đạt 401 và 403 cho 29/29 thao tác nghiệp vụ. Lệnh ghi kiểm Origin. Phiên kiểm đăng nhập, đăng xuất và thu hồi quyền. Bốn đường dẫn công khai gồm hai kiểm tra sức khỏe, đăng nhập và callback |
| HH41–43 | [Quyền giao diện](../../../tests/ui/permissions.spec.ts) kiểm SKU ngừng, ẩn giá và nhà cung cấp, chặn URL, làm mới phiên khi bị từ chối và nút hoàn thành theo phiếu. HH42 còn đối chiếu đầy đủ các trường hợp giao diện |

## Phát hiện

Các lỗi sau đã sửa theo phê duyệt trong chat và kiểm lại. Không còn Blocker đã biết trong các ca cục bộ.

- **Major · Phân quyền** — [Danh sách phiếu](../../../apps/server/src/modules/receiving/receipt-directory.ts#L53) từng trả null cho canComplete khi phiếu chưa gán người phụ trách. Đã dùng so sánh an toàn với null. [Ca phạm vi](../../../tests/integration/rbac.test.ts#L188) kiểm người tạo, người phụ trách, người chỉ được xem và người được sửa, gồm PDF và liên kết thẻ kho. Chưa mở thao tác giao việc trên giao diện.
- **Major · Hiệu năng** — [Migration 014](../../../apps/server/migrations/014-account-permissions.ts#L28) bổ sung chỉ mục theo người tạo và người phụ trách để lọc trước khi lấy 100 phiếu. Chưa đo tải thật.
- **Major · Giao diện** — [App](../../../apps/web/src/app/App.tsx#L65) kiểm tra lại phiên khi API từ chối, xóa dữ liệu đệm khi quyền thay đổi. [Nút hoàn thành](../../../apps/web/src/features/receiving/Receipts.tsx#L68) cần cả quyền thao tác và cờ trên phiếu.
- **Minor · Kiểm thử** — [Sổ kho](../../../tests/integration/inventory-post.test.ts#L24) đã nạp migration quyền. [Thuộc tính](../../../tests/integration/attributes.test.ts#L146) đối chiếu audit theo đối tượng vì các ca dùng chung một chủ shop. [Đơn vị](../../../tests/integration/units.test.ts#L212) kiểm 403 với Staff vào hàng chờ gán đơn vị.
- **Minor · Hợp đồng** — [OpenAPI](../../openapi.yaml) khai báo lỗi 401/403 và giá tùy quyền trong dữ liệu sao chép. Đã sinh lại client và kiểm tra kiểu.

## Chưa kiểm chứng được

- Chưa chạy [CI](../../../.github/workflows/ci.yml#L35), audit phụ thuộc qua mạng, build image API/worker và chuyển đổi staging. Không có kết luận về lỗ hổng phụ thuộc.
- Chưa có màn cấp quyền hoặc giao người phụ trách chạy thật. Chỉ kiểm các mã quyền của chức năng hiện có. Danh sách mã xem ở [Swagger](../../swagger.md).

## Lệnh đã chạy và kết quả

| Lệnh hoặc nhóm lệnh | Kết quả cuối |
|---|---|
| git status, git diff, git diff --check, rg, đọc mã và caller | Đối chiếu thay đổi, kiểm khoảng trắng và liên kết, giữ nhánh hiện tại |
| pnpm run api:generate, typecheck, lint, build | Đạt. Sinh lại không đổi mã băm client |
| pnpm run test:unit | 25/25 |
| pg_ctl, createdb, vitest run tests/integration --testTimeout 30000 --maxWorkers=4 | 105/105 trên PostgreSQL 18 riêng. Đã sửa dữ liệu thử, kỳ vọng quyền và trường hợp canComplete trước khi đạt |
| initdb, pg_ctl, migrate, seed-dev --e2e, seed-dev, psql | Cụm thử mới, chạy seed hai lần vẫn 4 nhân viên. Một nhân viên thử được cấp 5 quyền hàng hóa, hai Staff còn lại trống quyền |
| playwright test --config playwright.ui.config.ts --workers=3 | 81 ca trước và 3 ca mới, tổng 84/84 |
| docker desktop start, docker start, node .local/stage3-1212/run.mjs e2e, docker stop, docker desktop stop | 8/8 trên Keycloak, PostgreSQL, kho tệp và trình duyệt cục bộ. Dừng dịch vụ sau kiểm tra |
| Đối chiếu lịch Excel | Công cụ tạo bản nháp báo lỗi khi thoát. Kiểm giá trị xuất rồi chuyển 13 ô ở 6 dòng vào bản sao lịch. Đã mở lại và so sánh các phần khác với bản gốc |

## Chuyển đổi và quay lui

Trước chuyển đổi, xác nhận đúng một Admin đang hoạt động, sao lưu, phục hồi thử và lập danh sách quyền được duyệt cho từng Staff. Dừng ghi, API và worker. Áp dụng migration theo thứ tự đến 014, kiểm tra số tài khoản, nhân viên, chứng từ và quyền trống của Staff. Chỉ cấp các quyền đã duyệt. Không chạy seed dev trên shop. Triển khai đồng bộ API, worker và web, kiểm tra lại phiên cũ và các đường dẫn bị giới hạn trước khi mở ghi.

Nếu chưa mở ghi, phục hồi bản sao trước 014 cùng phiên bản ứng dụng cũ và kiểm lại quyền trước khi cho đăng nhập. Sau khi có phát sinh, dừng ghi, lưu bản hiện tại, phục hồi cô lập và đối soát giao dịch cùng quyền từng tài khoản. Không tự chuyển Staff về các vai trò cũ vì có thể cấp thừa quyền.
