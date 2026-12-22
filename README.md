# Mya Cosmetics Store

[Tiến độ và checklist theo nghiệp vụ](docs/progress/README.md) · [Hồ sơ nghiệm thu các chặng](docs/archive/)

Monorepo cho hệ thống kho nội bộ. Luồng đầu tiên gồm đăng nhập, tạo SKU, lập và hoàn thành phiếu nhập, đối chiếu tồn và mở PDF nội bộ.

| Thư mục | Chức năng |
|---|---|
| `apps/web` | React và Vite, giao diện tiếng Việt |
| `apps/server` | NestJS API, worker, migration và nghiệp vụ kho |
| `packages/api-client` | Client TypeScript sinh từ OpenAPI |
| `infra` | Docker Compose local, Keycloak realm và cấu hình ảnh server |
| `tests` | Kiểm thử đơn vị, PostgreSQL thật và Playwright |
| `docs` | Đặc tả KiotViet, kiến trúc, ADR, OpenAPI và hướng dẫn vận hành |

## Phân quyền theo tài khoản

Sau [migration 014](apps/server/migrations/014-account-permissions.ts), giữ một ADMIN đang hoạt động. Tài khoản còn lại chuyển thành STAFF chưa có quyền. Xem [quyền theo API](docs/swagger.md) và [quy trình chuyển đổi](docs/archive/stages-01-34/stage-5-verification.md) trước khi nâng cấp.

Lệnh `pnpm db:seed:dev` để Staff trống quyền. Riêng lần khởi tạo cơ sở dữ liệu dev mới dành cho E2E, dùng `pnpm --filter @mya/server run db:seed:dev --e2e` thay lệnh seed thường. Tài khoản thử warehouse nhận quyền tạo, sửa và xem giá hàng hóa. Lệnh không cấp lại quyền cho tài khoản đã tồn tại.

### Tài khoản Staff từ chặng 61

Chạy migration 037 trước khi cập nhật API, sau đó cập nhật web. Tài khoản cũ giữ nguyên ID và không được tự ghép theo tên. Xem [hướng dẫn cấu hình và kiểm tra](docs/archive/stages-35-63/stage-61-verification.md). Các thao tác với Keycloak cần một client dịch vụ riêng, cấu hình trên server bằng `STAFF_CLIENT_ID` và `STAFF_CLIENT_SECRET`. Không dùng client đăng nhập làm client quản trị. Không đưa bí mật vào web hoặc Git.

## Chạy local trên Windows

Cần Node.js 24.16.0, pnpm 11.25.0 và Docker Desktop ở chế độ Linux containers. Mở PowerShell tại thư mục repo. Chạy từ trên xuống khi thiết lập máy mới.

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile --store-dir .local/pnpm-store
docker compose -f infra/compose.yaml up -d --wait --wait-timeout 220
pnpm db:migrate
pnpm db:seed:dev
pnpm storage:setup:dev
$env:PLAYWRIGHT_SKIP_BROWSER_GC = '1'
pnpm exec playwright install chromium
pnpm dev
```

Mở [http://localhost:5173](http://localhost:5173). Chọn **Đăng nhập**. Tài khoản mẫu và mật khẩu chỉ dành cho local được khai báo trong [realm Keycloak thử](infra/keycloak/mya-local-realm.json). Chỉ `admin` có toàn quyền. Các tài khoản còn lại là Staff, nhận quyền theo từng tài khoản.

| Dịch vụ | Cổng local |
|---|---|
| Web và proxy tới API/OIDC | `localhost:5173` |
| API | `127.0.0.1:3000` |
| PostgreSQL | `127.0.0.1:55432`, DB `mya_dev` và `mya_test` |
| Keycloak | `localhost:58080` |
| S3 local | `127.0.0.1:59000`, RustFS |

Dừng tiến trình `pnpm dev` bằng Ctrl+C. Có thể dừng ba container bằng `docker compose -f infra/compose.yaml stop`, giữ dữ liệu trong volume. Nếu cổng bị bận, đối chiếu `infra/compose.yaml`, `.env`, Vite proxy và redirect URI trong realm trước khi đổi cổng.

## Xem thử giao diện Tổng quan

Cài sẵn các dependency của repo rồi chạy lệnh dưới đây trong PowerShell tại thư mục dự án.

```powershell
pnpm --filter @mya/web run dev --mode dashboard-preview
```

Mở [Tổng quan tại cổng 5173](http://127.0.0.1:5173). Chế độ Vite này hiển thị bản mẫu ở trang chủ để duyệt giao diện bằng dữ liệu tĩnh. Bản chạy thông thường dùng màn đăng nhập hiện có. Xem [design system Mya](docs/frontend-design-system.md).

### Xem thử Danh sách Hàng hóa

```powershell
pnpm --filter @mya/web run dev --mode products-preview --port 5175
```

Mở [Danh sách Hàng hóa tại cổng 5175](http://127.0.0.1:5175/products). Bản mẫu có bộ lọc nhóm, thời gian, nhà cung cấp, vị trí và loại hàng, cùng các cột giá, khách đặt và thời gian tạo. SKU thử được lưu trong bộ nhớ cho phiên xem thử và đặt lại khi tải lại trang. Màn hình dùng API hiện tại hiển thị thông tin SKU, tên và tồn thực tế.

## Kiểm tra và CI

```powershell
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm build
pnpm test:ui
pnpm test:e2e
```

Test UI chạy bằng Chromium và Vite ở cổng 5174. Các test trong `tests/ui` giả lập API và chạy độc lập với backend. Test tích hợp ghi fixture vào database riêng có hậu tố `_test`. Test E2E đăng nhập qua Keycloak, tạo SKU và phiếu nhãn E2E trong database dev, kiểm quyền API, nhận PDF và đối chiếu tồn. Không trỏ `.env` hoặc `TEST_DATABASE_URL` đến dữ liệu thật. `pnpm api:generate` chạy sau khi cập nhật `docs/openapi.yaml` và commit luôn client sinh ra.

[GitHub Actions](.github/workflows/ci.yml) chạy trên PR, push vào `main` và khi kích hoạt thủ công. Workflow dùng lockfile, kiểm tra client OpenAPI, lint, typecheck, build, audit và chạy test với dịch vụ riêng trên runner. [CI trên main tại e388fbe](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50883519363) đã đạt. Xem [kết quả kiểm thử và giới hạn](docs/archive/stages-123-143/stage-142-review.md).

### Kiểm chứng thiết lập ban đầu

- Docker Compose đã chạy PostgreSQL, Keycloak và RustFS. Migration, seed local và tạo bucket đã thành công.
- `pnpm install --frozen-lockfile`, `pnpm api:generate`, lint, typecheck và build chạy thành công. `pnpm audit --audit-level high` trả về 0 lỗ hổng npm được báo cáo ở thời điểm kiểm tra.
- Hai test đơn vị, ba test tích hợp PostgreSQL và hai test Playwright đã qua. Playwright xác nhận đăng nhập, tạo hàng, ghi tăng tồn, tải được PDF và API chặn vai trò thiếu quyền.
- Docker build thành công cho cả API và worker. Smoke test với worker container không có mạng tạo PDF 21.278 byte.
- CI trên GitHub đã được xác minh sau đợt thiết lập ban đầu. Diễn tập phục hồi production vẫn chưa được kiểm chứng.

## Đơn vị tính cho SKU

Trong **Thiết lập → Hàng hóa → Đơn vị tính**, quản trị viên tạo danh mục theo hàng shop đang bán. Mỗi SKU mới phải chọn một đơn vị cơ bản. Để xử lý SKU cũ, vào **Hàng hóa**, chọn bộ lọc **Chưa gán đơn vị**, mở chi tiết SKU rồi gán đơn vị phù hợp. Thao tác gán giữ nguyên số tồn và chứng từ. Đơn vị đã gán được khóa trên SKU. Quản trị viên vẫn có thể đổi tên danh mục.

## Phạm vi hiện tại

Có luồng danh mục → phiếu nhập nháp → hoàn thành → thẻ kho → PDF, kèm OIDC và phân quyền cơ bản. Danh sách hàng hóa phân trang theo Product. Quản trị viên quản lý tên thuộc tính trong Thiết lập. Form Hàng nhiều biến thể tạo các SKU được chọn trong cùng lượt lưu, mỗi SKU có tồn đầu 0. Nút **Hiển thị cột** lưu lựa chọn theo tài khoản cho Mã hàng, Tên hàng, Tồn thực tế và Trạng thái tồn. Bộ chọn SKU khi lập phiếu và danh sách phiếu hiện giới hạn 100 mục. Quản lý nhà cung cấp chính thức, sửa/đảo phiếu, cân bằng kiểm kho, giữ/xuất kho theo đơn, website nguồn, báo cáo, nhà cung cấp hóa đơn điện tử và giám sát production thuộc các chặng kế tiếp. PDF đang tạo là chứng từ nội bộ của phiếu nhập.

Xem [kiến trúc](docs/inventory-system-architecture.md), [đặc tả](docs/kiotviet-inventory-spec.md), [quyết định lưu tệp local](docs/adr/0001-local-object-storage.md) và [runbook](docs/runbooks/local-and-release.md).
