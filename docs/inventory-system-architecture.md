# Kiến trúc hệ thống quản lý kho và xử lý đơn hàng

> **Phần đã bị thay thế (cập nhật 12/12/2026).** Vẫn dùng tài liệu này cho stack, cấu trúc module, quy ước khóa/transaction, worker và vận hành. Các nội dung sau không còn hiệu lực, theo ADR trong `docs/adr/`:
>
> - Giữ hàng (`reserved`, `stock_reservations`, luồng `RESERVED → DISPATCHED`): phiếu đặt không giữ tồn; xuất kho tại "Đã lấy hàng" (ADR 0005, 0013, 0014).
> - Nhận đơn ngoài qua webhook từ website nguồn: thay bằng mô hình Store là nguồn, đơn web thành Phiếu đặt (ADR 0002, 0005, 0016).
> - HĐĐT, nhiều vai trò WAREHOUSE/ORDERS/ACCOUNTING (ADR 0004, 0006).
> - Các quyết định "cần chốt" ở mục 11 đã được chốt trong ADR 0003, 0007, 0010, 0014.

**Trạng thái đề xuất · 21/11/2026**  
Tài liệu nghiệp vụ gốc: [Đặc tả quản lý kho tham chiếu KiotViet](kiotviet-inventory-spec.md).

## Mốc triển khai giai đoạn 3 · 19/12/2026

Mốc mã `7635d5e`; xem [ma trận Chặng 77](archive/stages-64-122/stage-77-phase-3-review.md). Phần dưới tiếp tục là tài liệu thiết kế lịch sử; khi có mâu thuẫn, áp dụng ADR và mã chạy hiện hành.

- API NestJS/Fastify, phiên OIDC + quyền Admin/Staff, Kysely/PostgreSQL. Hàng hóa, danh mục NCC, nhập/trả hàng nhập, kiểm kho và giá đã có luồng sử dụng thật trong mã; không xem các màn `*Preview` là chức năng đã nối.
- Nhập/trả hoàn thành ghi tồn và bút toán liên quan theo transaction, chống ghi lặp. Công nợ NCC đã có bút toán của luồng nhập/trả; chưa có sổ tổng hợp/đối soát đầu kỳ. Kiểm kho dùng phiên bản và snapshot khi cân bằng.
- PDF A4 nhận diện cửa hàng từ snapshot và logo bất biến trong kho tệp riêng. Luồng cũ dùng snapshot/renderer tương thích; không lấy logo mới để thay chứng từ cũ. API và worker kiểm riêng quyền và khả năng chạy Chromium.
- Giá phụ không sửa giá nguồn website. Origin đọc giá chung theo ADR; chưa có bằng chứng đo đồng bộ trên website thật. Tiền tệ chỉ đọc VND; đơn giá/giá vốn nội bộ bảo toàn phần lẻ. Không áp dụng định dạng tiền lên số lượng, hệ số hoặc tỷ lệ.

## 1. Phạm vi và giả định thiết kế

Hệ thống phục vụ một doanh nghiệp với một kho đang hoạt động. Nhân viên quản lý SKU, nhà cung cấp, phiếu nhập, kiểm kho, đơn nhận từ website ngoài, xuất kho, chứng từ PDF và hóa đơn điện tử. Giao diện là ứng dụng quản trị nội bộ, ưu tiên bảng dữ liệu và thao tác bàn phím trên desktop.

Website bán hàng chưa được triển khai. Bản đầu có nhập đơn thủ công và bộ tạo sự kiện mẫu để kiểm thử cùng một luồng xử lý đơn. Nhà cung cấp HĐĐT chưa được chọn. Có thể phát triển giao diện, trạng thái, quyền và bộ mô phỏng trước, sau đó kết nối sandbox của nhà cung cấp đã chọn.

Các mức tải sau dùng để thiết kế và kiểm thử ban đầu, cần thay bằng số liệu của khách trước triển khai:

| Chỉ tiêu | Giả định hoặc mục tiêu ban đầu |
|---|---|
| Tải dữ liệu | 30 người thao tác đồng thời, 10.000 SKU, 2.000 đơn/ngày. Bộ dữ liệu kiểm thử có 1 triệu dòng biến động kho. |
| Độ trễ | P95 API danh sách dưới 500 ms và lệnh ghi nội bộ dưới 800 ms tại tải giả định. Đo riêng thời gian chờ hệ thống bên ngoài. |
| Xử lý nền | P95 PDF nội bộ sẵn sàng trong 30 giây khi hệ thống bình thường. Cảnh báo khi công việc quá hạn hoặc tồn đọng tăng liên tục. |
| Khôi phục | Mục tiêu đề xuất RPO ≤ 15 phút, RTO ≤ 4 giờ. Xác nhận ngân sách và diễn tập khôi phục trước khi cam kết. |
| Môi trường | Local, staging và production dùng cơ sở dữ liệu, tài khoản tích hợp và bucket riêng. Staging dùng dữ liệu giả hoặc dữ liệu đã ẩn danh. |

## 2. Kiến trúc tổng thể

```mermaid
flowchart LR
  U["Nhân viên"] --> E["HTTPS / cùng origin"]
  E --> W["React SPA"]
  E --> A["NestJS API"]
  S["Website bán hàng"] -->|"Webhook đã xác thực"| E
  A <-->|"OIDC"| I["Nhà cung cấp danh tính"]
  A --> P[("PostgreSQL")]
  B["Worker Node.js"] --> P
  B -->|"Phát hành và tra cứu"| V["Nhà cung cấp HĐĐT"]
  B -->|"PDF, XML, tệp xuất"| O[("Object storage riêng tư")]
  B -->|"Gửi trạng thái và đối soát"| S
  A -->|"Tệp đã kiểm tra quyền"| O
```

- **Web** phục vụ tệp React tĩnh. Người dùng thao tác qua API cùng origin. Trong local, Vite chuyển tiếp `/api` và `/auth` sang NestJS.
- **API** xử lý danh tính, quyền, đọc dữ liệu và lệnh nghiệp vụ. Một giao dịch PostgreSQL chứa các thay đổi cần hoàn thành cùng nhau, ví dụ phiếu nhập, số dư và thẻ kho.
- **Worker** chạy riêng để đồng bộ đơn, đối soát, kết xuất báo cáo/PDF và làm việc với nhà cung cấp HĐĐT. API và worker có hai entry point trong cùng ứng dụng server, dùng lại các module nghiệp vụ và được triển khai độc lập từ cùng bản phát hành.
- **PostgreSQL** lưu dữ liệu nghiệp vụ, phiên đăng nhập và công việc nền. Tệp được lưu trong object storage, bản ghi PostgreSQL giữ khóa tệp, loại, kích thước và hash.

## 3. Tech stack

| Lớp | Lựa chọn | Lý do |
|---|---|---|
| Runtime và workspace | Node.js **24 LTS**, TypeScript strict, pnpm workspaces | Một ngôn ngữ suốt ứng dụng. Ghim phiên bản patch, package manager và lockfile khi tạo repo. [Node.js](https://nodejs.org/en/about/previous-releases), [pnpm](https://pnpm.io/workspaces) |
| Web | React + Vite, React Router, TanStack Query và Table, React Hook Form + Zod, Tailwind CSS + Radix UI | Vite build tĩnh cho trang nội bộ. Router lưu bộ lọc trên URL. Query quản lý dữ liệu server. Bảng phân trang phía máy chủ. [Vite](https://vite.dev/guide/) |
| API | NestJS + Fastify, REST, Swagger/OpenAPI, client TypeScript sinh bằng `openapi-typescript` | Module, guard, validation và hợp đồng API có cấu trúc. CI kiểm tra client sinh ra khớp OpenAPI. [NestJS HTTP adapter](https://docs.nestjs.com/techniques/performance) |
| Dữ liệu | PostgreSQL 18, `pg` + Kysely, migrations có phiên bản | Chủ động SQL, chỉ mục, khóa hàng và giao dịch. Kiểu Kysely được tạo từ schema đã migrate. [Kysely migrations](https://kysely.dev/docs/migrations), [PostgreSQL locking](https://www.postgresql.org/docs/18/explicit-locking.html) |
| Việc nền | Worker Node.js, bảng công việc trong PostgreSQL, `FOR UPDATE SKIP LOCKED` khi nhận job | Có thể tạo công việc cùng giao dịch lưu dữ liệu nghiệp vụ. Lease và retry được kiểm thử bằng PostgreSQL thật. [PostgreSQL SELECT](https://www.postgresql.org/docs/18/sql-select.html) |
| Danh tính và phiên | OpenID Connect, Keycloak cho local, OIDC được quản lý cho production, phiên opaque lưu PostgreSQL | Ứng dụng quản lý quyền kho bằng vai trò nội bộ. IdP phụ trách danh tính, MFA và phục hồi tài khoản. [Keycloak local](https://www.keycloak.org/getting-started/getting-started-docker) |
| Tệp và PDF | Bucket S3 hoặc tương thích S3, MinIO local, Playwright Chromium trong ảnh worker | PDF sinh từ template cố định và snapshot, hỗ trợ font tiếng Việt nhúng trong worker. [Playwright PDF](https://playwright.dev/docs/api/class-page#page-pdf) |
| Chất lượng và vận hành | ESLint, Prettier, Vitest, Testcontainers PostgreSQL, Playwright E2E, Pino, OpenTelemetry, Docker Compose local, GitHub Actions CI | Test quy tắc và tranh chấp dữ liệu với DB thật. Theo dõi request và job qua correlation ID. Nếu chọn nền tảng Git khác, chuyển các bước CI tương đương. |

Cấu hình khởi điểm cho production gồm một dịch vụ web tĩnh sau HTTPS, một API, một worker và PostgreSQL được quản lý với backup/PITR. Web và API dùng cùng hostname qua reverse proxy. Dùng một môi trường triển khai container được quản lý hoặc máy chủ container nếu đội đã có người vận hành. Chốt nhà cung cấp triển khai khi biết ngân sách, vị trí lưu dữ liệu và quy trình vận hành.

## 4. Ranh giới module và cấu trúc thư mục

| Module | Trách nhiệm |
|---|---|
| `identity` | Ánh xạ OIDC issuer/sub sang người dùng, session, vai trò, quyền. |
| `catalog`, `suppliers` | Danh mục, SKU, nhóm, barcode, hồ sơ nhà cung cấp. Sản phẩm từng có chứng từ được ngừng hoạt động theo nghiệp vụ. |
| `inventory` | Số dư, giữ hàng, thẻ kho, định giá tồn. Module duy nhất được ghi các bảng tồn. |
| `receiving`, `stock-counts` | Vòng đời phiếu nhập và phiếu kiểm. Gọi interface của `inventory` trong cùng giao dịch khi hoàn thành. |
| `orders`, `fulfillment` | Đơn, trạng thái thanh toán, xử lý giữ hàng, phiếu xuất, hủy và hoàn. |
| `documents`, `e-invoicing` | Snapshot chứng từ, PDF, mẫu in, phát hành và đối soát HĐĐT qua adapter. |
| `integrations` | Nhận webhook, chuẩn hóa đơn nguồn, đối chiếu SKU, gửi lại trạng thái, hàng lỗi. Gọi lệnh của `orders`, không thao tác tồn trực tiếp. |
| `reporting`, `audit` | Truy vấn báo cáo và lưu nhật ký phục vụ truy vết. Báo cáo đọc dữ liệu qua query riêng, các lệnh ghi đi qua module sở hữu. |

```text
inventory-admin/
  apps/
    web/
      src/
        app/                     # Router, auth guard, layout, providers
        features/
          dashboard/
          products/
          receiving/
          stock-counts/
          orders/
          documents/
          e-invoices/
          reports/
          settings/
        components/              # Bảng, ô tiền, bộ lọc, trạng thái, form
        lib/                     # HTTP client, format, xử lý lỗi giao diện
    server/
      src/
        bootstrap/
          api.ts
          worker.ts
        modules/
          identity/
          catalog/
          suppliers/
          inventory/
          receiving/
          stock-counts/
          orders/
          fulfillment/
          documents/
          e-invoicing/
          integrations/
          reporting/
          audit/
        platform/
          db/                    # Pool, unit of work, kiểu schema đã sinh
          jobs/                  # Nhận job, lease, retry, dead-letter
          storage/
          http/
          observability/
          config/
      migrations/                # Một lịch sử migration, có thứ tự
      seeds/                     # Vai trò chuẩn, kho trung tâm, fixture dev
      tests/integration/
  packages/
    api-client/                  # Kiểu OpenAPI được sinh + client dùng ở web
    config/                      # TS/ESLint dùng chung
  tests/
    e2e/
    fixtures/
  infra/
    compose.yaml
    docker/
    keycloak/                    # Realm dev, bootstrap tài khoản giả
    deploy/                      # Cấu hình staging/production, không có secret
  docs/
    architecture.md
    adr/
    runbooks/
  .github/workflows/
  .env.example
  pnpm-workspace.yaml
  pnpm-lock.yaml
  package.json
  README.md
```

Module có logic phức tạp chia thành `domain/`, `application/`, `infra/`, `http/`. Module CRUD nhỏ có thể giữ cấu trúc gọn. Controller xác thực đầu vào, gọi use case và ánh xạ lỗi. Use case có quyền mở giao dịch. Repository nhận transaction từ use case. Khi phiếu nhập gọi inventory, cả hai dùng cùng transaction. Chặn import xuyên module ngoài public interface bằng ESLint và kiểm tra trong CI. Web chỉ import `api-client` và mã của frontend.

Frontend giữ route theo nghiệp vụ, ví dụ `/warehouse/receipts/:id` và `/orders/:id`. Search, filter, sort và cursor nằm trên URL. Form nháp dùng state cục bộ và lưu nháp qua API. Mỗi lệnh hoàn thành có trạng thái chờ, kết quả và cách tải lại khi gặp xung đột. Thiết kế có bộ component và nhận diện riêng, ưu tiên cách thao tác quen thuộc của nhân viên kho.

## 5. Dữ liệu và giao dịch kho

### 5.1 Mô hình dữ liệu

| Nhóm | Bảng và ràng buộc chính |
|---|---|
| Danh mục | `warehouses`, `products`, `categories`, `suppliers`. Database dành cho một doanh nghiệp. Chỉ có một kho hoạt động trong P0. Unique SKU chuẩn hóa. Barcode optional, unique khi có nếu nghiệp vụ xác nhận mã dùng chung không hợp lệ. |
| Tồn | `stock_balances` khóa chính `(warehouse_id, product_id)`, `on_hand`, `reserved`, `on_hand_version`. Ràng buộc `0 <= reserved <= on_hand`. `stock_movements` chỉ thêm dòng, có delta, số trước/sau, giá trị, lý do, tham chiếu dòng chứng từ và thứ tự theo SKU. |
| Giữ hàng | `stock_reservations` theo dòng đơn và kho, có số lượng còn hiệu lực. Unique cho một dòng đơn ở P0. Giữ/giải phóng có lịch sử riêng để truy ra đổi tồn khả dụng dù tồn thực tế giữ nguyên. |
| Phiếu kho | `purchase_receipts`, `purchase_receipt_lines`, `stock_counts`, `stock_count_lines`, `shipments`, `shipment_lines`. Mã hiển thị riêng ID kỹ thuật. Dấu thời gian, người lập, người hoàn thành và version cho chỉnh sửa nháp. |
| Đơn | `orders`, `order_lines`, `order_events`, `external_sku_mappings`. Unique `(source_id, external_order_id)` cho đơn ngoài. Trạng thái xử lý, thanh toán và xuất kho tách riêng. |
| Tích hợp | `integration_inbox` unique `(source_id, event_id)`, `jobs`, `idempotency_records`, `integration_connections`. Payload cần mã hóa hoặc lọc theo độ nhạy, chính sách lưu có thời hạn. Bí mật lưu bên ngoài database ứng dụng hoặc dưới tham chiếu mã hóa. |
| Chứng từ | `documents` chứa snapshot bất biến, `document_files` chứa phiên bản render, blob key và SHA-256, `e_invoices` chứa trạng thái phát hành, tham chiếu đối tác và liên kết hóa đơn gốc khi điều chỉnh. |
| Danh tính và audit | `users`, `roles`, `user_roles`, `role_permissions`, `sessions`, `audit_logs`. Audit thay đổi nghiệp vụ gồm actor, hành động, entity, lúc thực hiện và correlation ID. |

- Dùng UUID cho ID kỹ thuật. Mã hiển thị cấp bằng sequence hoặc bộ đếm trong DB, unique theo loại và phạm vi. Chấp nhận khoảng trống số cho chứng từ nội bộ. Số HĐĐT thuộc quy trình riêng của nhà cung cấp.
- Dùng `timestamptz`, lưu UTC và hiển thị theo `Asia/Ho_Chi_Minh`. Tách thời điểm ghi hệ thống và ngày nghiệp vụ. Chuẩn hóa múi giờ cho mọi bộ lọc theo ngày. P0 khóa ngày ghi kho theo ngày hiện tại hoặc quy tắc được duyệt để tránh sửa ngược báo cáo.
- PostgreSQL `numeric(18,3)` cho lượng nếu cần số lẻ, mặc định P0 chỉ nhận số nguyên với đơn vị chiếc. Tiền và giá vốn lưu decimal chính xác. API gửi các giá trị decimal dạng chuỗi, backend dùng decimal arithmetic, quy tắc làm tròn VND tập trung. Snapshot lưu từng số đã làm tròn và quy tắc tính áp dụng.
- Chỉ mục ban đầu gồm SKU chuẩn hóa, biến động theo `(warehouse_id, product_id, occurred_at, id)`, đơn theo `(status, created_at, id)`, chứng từ theo loại/ngày và job đang chờ theo `(status, run_at, id)`. Đo truy vấn tìm kiếm theo tên trước khi thêm `pg_trgm`. Cursor có khóa phụ ID để sắp xếp ổn định.

### 5.2 Các bất biến cần giữ

1. **Nhập kho.** Nháp chỉ lưu phiếu. Hoàn thành khóa phiếu, kiểm tra quyền và trạng thái, khóa các dòng số dư theo thứ tự khóa ổn định, ghi biến động, số dư, audit và job PDF trong cùng transaction. Một nguồn biến động hợp lệ chỉ được ghi một lần nhờ unique theo loại nguồn, dòng chứng từ và loại biến động. Retry cùng yêu cầu trả về kết quả đã ghi.
2. **Giữ và xuất kho.** Khi xác nhận, kiểm tra `on_hand - reserved >= requested` dưới khóa và giữ toàn bộ đơn trong P0. Khi xuất, dùng chính số đã giữ của đơn để giảm đồng thời `on_hand` và `reserved`, tạo phiếu xuất và audit. Hủy trước xuất giải phóng giữ. Hủy sau xuất đi qua phiếu hoàn/đảo đúng nghiệp vụ. Nhiều request xử lý cùng SKU được tuần tự hóa trên số dư.
3. **Kiểm kho.** Khi lấy tồn mẫu, lưu `on_hand_version` và số hiện có. Khi duyệt, khóa các dòng và so lại version. Nếu phát sinh nhập/xuất, trả `409 STOCK_COUNT_STALE` để làm mới và xác nhận số đếm. Biến động giữ hàng đơn thuần không đổi `on_hand_version`, nhưng nếu số đếm nhỏ hơn tồn đã giữ, trả lỗi và yêu cầu xử lý đơn giữ trước. Dòng chưa đếm không ngầm tính thành 0.
4. **Giá vốn.** Giả định để triển khai là bình quân di động nếu khách xác nhận. Sau nhập, giá trị tồn mới bằng giá trị tồn cũ cộng giá trị nhập. Xuất chụp giá vốn tại thời điểm xuất và điều chỉnh chênh lệch làm tròn về 0 khi hết tồn. Quy tắc phí nhập, hàng trả, đảo phiếu và giá trị điều chỉnh kiểm kho phải có ví dụ được duyệt trước khi triển khai đối soát giá trị. Hoàn thành phiếu cũ là bút toán mới, không cập nhật ngược lịch sử.
5. **Thẻ kho và đối soát.** Số dư phục vụ đọc nhanh. Đối soát định kỳ giữa số dư, tổng biến động và lượng giữ còn hiệu lực, báo lỗi nếu lệch. Chỉnh tồn qua chứng từ có lý do, phân quyền và audit. Số dư khởi tạo tại tạo SKU/kho hoặc bằng insert idempotent trước khi lấy khóa.

Dùng PostgreSQL `READ COMMITTED` cùng khóa hàng cho lệnh ghi. Tất cả lệnh dùng quy ước khóa header trước, sau đó khóa số dư theo warehouse/SKU, rồi mới cập nhật dòng phụ thuộc. Không gọi HTTP trong giao dịch. Deadlock có thể retry giới hạn tại biên lệnh với cùng khóa idempotency. `version` hoặc `If-Match` bảo vệ chỉnh sửa nháp đồng thời. [PostgreSQL transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html)

## 6. Hợp đồng API và đồng bộ đơn

| API dưới `/api/v1` | Mục đích |
|---|---|
| `GET/POST /products`, `PATCH /products/{id}`, `GET /products/{id}/stock-ledger` | Danh mục, tìm kiếm, cập nhật, lịch sử biến động. |
| `GET/POST /purchase-receipts`, `PATCH /purchase-receipts/{id}`, `POST /purchase-receipts/{id}/complete` | Tạo nháp, sửa và hoàn thành nhập. Lệnh đảo phiếu là endpoint theo nghiệp vụ riêng. |
| `GET/POST /stock-counts`, `PATCH /stock-counts/{id}`, `POST /stock-counts/{id}/reconcile` | Đếm nháp, kiểm tra snapshot và cập nhật chênh lệch. |
| `GET/POST /orders`, `GET /orders/{id}`, `POST /orders/{id}/confirm`, `POST /orders/{id}/dispatch`, `POST /orders/{id}/cancel` | Đơn thủ công, giữ hàng, xuất và hủy đúng trạng thái. |
| `POST /integrations/{source}/order-events`, `GET /integration-events`, `POST /integration-events/{id}/retry` | Tiếp nhận đơn ngoài, tra lỗi, xử lý lại theo quyền. |
| `GET /documents/{id}`, `GET /documents/{id}/files/{fileId}` | Trạng thái render, tải tệp sau kiểm tra quyền. |
| `POST /e-invoices/{id}/issue`, `GET /e-invoices/{id}`, `POST /e-invoices/{id}/reconcile` | Yêu cầu phát hành, xem kết quả, tra cứu tiến trình từ hệ thống đối tác. |
| `GET /reports/stock`, `POST /report-exports`, `GET /report-exports/{id}` | Báo cáo nhập–xuất–tồn, tạo tệp xuất bất đồng bộ và lấy kết quả. |

- Danh sách có giới hạn mặc định 25, tối đa 100, `next_cursor` và danh sách sort/filter cho phép theo endpoint. Validation tại API là nguồn xác thực. Trả lỗi dạng `application/problem+json` với mã nghiệp vụ, request ID và field errors khi cần. Dùng `409` cho xung đột tồn/version và `422` cho dữ liệu nghiệp vụ không hợp lệ.
- Các lệnh thay đổi tồn/phát hành dùng `Idempotency-Key`. Khóa được phân vùng theo nguồn/actor và loại lệnh, gắn với digest dữ liệu chuẩn hóa. Cùng key và payload trả lại cùng kết quả. Cùng key với payload khác trả `409`. Các unique nghiệp vụ vẫn bảo vệ khi khóa API đã hết hạn hoặc gọi với key mới.

### 6.1 Hợp đồng tích hợp ban đầu

Sự kiện đơn dùng envelope có `schema_version`, `event_id`, `external_order_id`, `order_version`, `event_type`, `occurred_at` và payload là snapshot đơn đã chuẩn hóa. Mỗi dòng có `external_line_id`, `external_sku`, số lượng, giá, giảm giá, thuế và tiền tệ. Tách nguồn thông qua connection đã xác thực. Gửi snapshot đầy đủ cho phép xử lý version mới đến trước version cũ. Nếu nhà cung cấp chỉ gửi phần thay đổi, gặp thiếu version phải lấy lại snapshot theo API đối tác hoặc chuyển sang hàng chờ đối soát.

1. API giới hạn kích thước body, xác thực nguồn theo hợp đồng. Với HMAC, ký timestamp cùng raw body và kiểm tra thời hạn/chống phát lại. Ghi inbox và job xử lý cùng transaction. Trả `202` khi đã ghi bền vững. Sự kiện bị gửi lặp với cùng nội dung trả kết quả tiếp nhận. Cùng ID khác nội dung vào luồng xung đột.
2. Worker đọc inbox, chuẩn hóa, cập nhật theo khóa `(source_id, external_order_id)` và version. SKU chưa map hoặc đơn sai tiền đưa vào hàng chờ có mã lỗi. Hệ thống trả ACK khi đã nhận, còn kết quả nghiệp vụ được báo riêng.
3. Luồng chính: `RECEIVED → NEEDS_REVIEW/READY → RESERVED → DISPATCHED → COMPLETED`. Hủy trước xuất nhả tồn giữ. Đơn đã giữ hoặc đã xuất nhận thay đổi dòng/số lượng từ ngoài phải được kiểm tra theo trạng thái, đưa vào đối soát nếu không thể tự áp dụng. Trạng thái tiền, vận chuyển và HĐĐT được lưu riêng.
4. Outbound báo đơn được giữ, thiếu hàng, xuất hoặc hủy bằng event ID ổn định nếu đối tác hỗ trợ. Đối soát định kỳ theo cursor của đối tác, lưu checkpoint và đọc lại một đoạn chồng lấn rồi loại trùng. Kho là nơi quyết định tồn khả dụng. Website nguồn là nơi tạo đơn ngoài. Chiều đồng bộ tồn hiển thị cho khách chỉ bật sau khi hai bên thống nhất hợp đồng.

### 6.2 Công việc nền

Một bảng `jobs` đóng vai trò hàng đợi bền vững cho inbound, PDF, phát hành, đối soát và gửi trạng thái. Khi job xuất phát từ lệnh nghiệp vụ, insert job cùng transaction đóng vai trò transactional outbox. Mỗi loại job có `dedupe_key`, `attempt_count`, `run_at`, `lease_until`, `claim_token`, lỗi đã lọc và trạng thái theo dõi.

- Worker claim một batch nhỏ bằng `FOR UPDATE SKIP LOCKED`, lưu lease và token trong giao dịch ngắn rồi mới thực thi. Xác nhận hoàn thành/thất bại có điều kiện theo token hiện tại. Gia hạn lease cho tác vụ dài và thu hồi job quá hạn.
- Job có thể được giao lại nếu worker chết, nên action DB có unique key, còn tệp dùng blob key ổn định theo chứng từ và phiên bản. Hết số lần thử thì đưa vào hàng lỗi để nhân viên xem và retry qua API theo quyền. Lỗi tạm thời dùng backoff có jitter.
- Phân nhóm đồng thời theo loại. Ví dụ khởi điểm tiếp nhận đơn tối đa 4 job, PDF 2 job, phát hành theo giới hạn của nhà cung cấp. Số này là cấu hình thử tải và cần tính cả số bản sao worker. Cảnh báo theo tuổi job lâu nhất, số lần retry và job bị thu hồi lease.
- PDF/HĐĐT tách ra thành worker pool riêng khi tải render hoặc giới hạn đối tác ảnh hưởng đồng bộ đơn. Khi polling và bảng job gây áp lực đo được lên DB, thay phần hàng đợi bằng dịch vụ quản lý và giữ một outbox PostgreSQL làm cầu chuyển sự kiện.

## 7. Chứng từ, hóa đơn và quyền

- **PDF nội bộ.** Chốt snapshot của đối tác, dòng hàng, tổng tiền và phiên bản template tại thời điểm lập chứng từ. Worker render HTML/CSS từ template đóng gói, escape tất cả trường dữ liệu, dùng asset và font nội bộ. Trình render không mở URL tùy ý từ dữ liệu người dùng. Sau khi lưu tệp, ghi hash và metadata. UI có xem trước, chờ xử lý, lỗi tạo tệp và tải lại.
- **HĐĐT.** Tách adapter `issue`, `lookup`, `downloadArtifacts` và callback nếu có. Phát hành là hành động có quyền riêng và chỉ dành cho chứng từ đủ điều kiện. Worker dùng correlation key đã lưu trước khi gửi, tạo tối đa một yêu cầu hóa đơn gốc cho một chứng từ. Mất kết nối sau khi gửi thì chuyển sang **cần đối soát**, tra cứu trạng thái bằng khóa nhà cung cấp trước khi quyết định gửi lại. Nếu adapter không tra cứu tin cậy hoặc không bảo đảm idempotency, giữ để xử lý thủ công. Lưu số, ký hiệu, trạng thái và PDF/XML từ nhà cung cấp. Điều chỉnh/thay thế được ghi thành bản ghi riêng liên kết hóa đơn gốc. Chọn nhà cung cấp, kiểm thử sandbox và chốt mốc phát hành với khách/kế toán trước khi bật production.
- **Hóa đơn đầu vào.** P0 lưu số tham chiếu trên phiếu nhập. Đính kèm khi được xác nhận là một luồng riêng có giới hạn kích thước/loại tệp và quyền xem. Tự động nhận/đối soát hóa đơn đầu vào là P1, phụ thuộc nguồn dữ liệu được phép và điều kiện tài khoản.
- **Danh tính.** API thực hiện OIDC Authorization Code + PKCE, kiểm tra state/nonce và ánh xạ issuer/sub. Browser giữ cookie phiên `HttpOnly`, `Secure` trên HTTPS, `SameSite=Lax` theo luồng redirect. Lệnh ghi dùng bảo vệ CSRF và kiểm tra Origin. Session store hỗ trợ thu hồi, hết hạn và xoay ID lúc đăng nhập. API xác thực và kiểm quyền mọi lần đọc/ghi nhạy cảm. Dùng danh sách vai trò được quản trị duyệt trên ứng dụng.
- **Quyền riêng.** Kho lập/hoàn thành phiếu theo quyền. Quản lý duyệt kiểm kho và đảo. Nhân viên đơn xác nhận và chuẩn bị xuất. Kế toán phát hành, đối soát và tải hồ sơ HĐĐT. Quản trị cấu hình vai trò và kết nối. Quyền giá vốn, xuất dữ liệu và đối soát được cấp riêng. Tất cả file ở bucket riêng tư, mỗi lần tải kiểm tra quyền truy cập chứng từ, sau đó API stream hoặc cấp URL ký hạn ngắn.
- **Audit và dữ liệu riêng tư.** Tách audit nghiệp vụ khỏi log vận hành. Audit ghi thay đổi đã lọc, actor và lý do. Log/trace loại token, header xác thực, payload chứa thông tin người mua và URL ký. Giới hạn lưu inbox, file xuất và log theo mục đích lưu. Dùng secret manager production và tách tài khoản DB cho runtime, migrations, backup và IdP.

## 8. Setup từ repo trống

### 8.1 Nền tảng cần tạo trước

| Thứ tự | Việc triển khai | Tiêu chí hoàn thành |
|---|---|---|
| 1 | Khởi tạo Git, `pnpm-workspace.yaml`, `package.json` gốc, lockfile, phiên bản Node/pnpm, TS strict, ESLint và CI cơ bản. | Checkout mới cài đúng phiên bản và kiểm tra được dependency boundary. |
| 2 | Tạo Docker Compose cho PostgreSQL, Keycloak và MinIO. Pin phiên bản ảnh, health check và volume local. Bind dịch vụ dev vào loopback. | DB/IdP/object storage có thể khởi động, reset riêng theo môi trường local bằng quy trình được tài liệu hóa. |
| 3 | Tạo hai bootstrap API/worker, cấu hình kiểm tra env, kết nối SQL, health endpoint, logging có request ID, migration runner và seed. | Migrate được DB trống. Seed tạo một kho và vai trò chuẩn. Test xác nhận API và worker chạy với biến cấu hình đủ. |
| 4 | Tạo realm OIDC dev, một confidential client, callback local, người dùng giả từng vai trò và app session. | Đăng nhập, đăng xuất, hết hạn và từ chối truy cập sai vai trò qua API. |
| 5 | Tạo SPA, proxy dev `/api` và `/auth`, route shell, lỗi/tải/rỗng, OpenAPI và sinh client. | Người dùng đăng nhập mở được dashboard và danh mục giả. Dev/staging dùng cùng hợp đồng API. |
| 6 | Tạo skeleton job runner và bản thử sản phẩm → phiếu nhập → tăng tồn → PDF. | Luồng xuyên web/API/DB/worker/bucket chạy được trên local và CI trước khi làm các màn hình còn lại. |

Local dùng Node/pnpm và Docker Compose, chạy được từ PowerShell trên Windows. Port đề xuất: web `5173`, API `3000`, PostgreSQL `5432`, Keycloak `8080`, MinIO `9000` và console `9001`. Keycloak có dữ liệu riêng. URL local của app là `http://localhost:5173`, callback đi qua proxy và phải khớp chính xác cấu hình OIDC. API luôn có health endpoint riêng với cấu hình sẵn sàng phụ thuộc DB. Chromium và font được cài trong ảnh worker.

Các lệnh dưới đây là **giao diện CLI phải tạo trong scaffold**. Workspace khảo sát hiện chỉ có tài liệu, nên các script dự án chưa tồn tại.

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile
docker compose -f infra/compose.yaml up -d --wait postgres keycloak minio
pnpm db:migrate
pnpm db:seed:dev
pnpm dev
```

Commit khởi tạo tạo lockfile bằng lần cài đầu tiên. Những lần checkout sau dùng `--frozen-lockfile`. Seed dev phải từ chối chạy với cấu hình production. Production bootstrap một kho và vai trò chuẩn bằng lệnh tách riêng, với người dùng đầu tiên mời qua IdP. `.env.example` chỉ chứa tên biến và placeholder. Các script gốc nên có:

| Script | Hành vi |
|---|---|
| `dev` | Khởi động web, API và worker ở local, bật watch. |
| `db:migrate`, `db:seed:dev`, `db:types` | Migrate tiến, tạo fixture local, sinh kiểu DB từ database đã migrate. |
| `openapi:generate`, `api:generate` | Xuất hợp đồng OpenAPI từ bootstrap API rồi sinh client TypeScript. CI fail khi file đã commit bị lệch bản sinh. |
| `lint`, `typecheck`, `build` | Kiểm tra imports/module, kiểu, build web/API/worker. |
| `test:unit`, `test:integration`, `test:e2e` | Quy tắc thuần, PostgreSQL thật, và luồng người dùng qua browser. |

Biến cấu hình nhóm theo công dụng: `APP_ORIGIN`, `PORT`, `DATABASE_URL`, `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `SESSION_SECRET`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `OTEL_EXPORTER_OTLP_ENDPOINT`. Runtime production dùng secret injection hoặc workload identity cho thông tin kết nối nhạy cảm. Provider giả cho nguồn đơn và HĐĐT chỉ chạy được trong local/staging. Kích hoạt kết nối production bằng cờ cấu hình riêng sau khi nghiệm thu.

## 9. Kiểm thử, triển khai và vận hành

### 9.1 Kiểm thử cần có trước khi dùng dữ liệu thật

| Hạng mục | Tiêu chí chấp nhận |
|---|---|
| Nhập kho | Nháp tồn giữ nguyên. Hai request hoàn thành cùng phiếu chỉ tăng tồn một lần. Một lỗi giữa lúc cập nhật và ghi thẻ kho phải rollback cả phiếu. |
| Giữ, xuất và hủy | Hai transaction tranh cùng lượng tồn chỉ giữ/xuất phần đủ điều kiện. Hủy trước xuất nhả tồn giữ. Retry cùng yêu cầu không trừ tồn lần hai. |
| Kiểm kho | Số đếm cũ sau biến động trả lỗi có thể xử lý. Số đếm dưới lượng giữ bị chặn. Dòng chưa đếm giữ trạng thái riêng. |
| Webhook và phục hồi | Cùng sự kiện gửi lặp, ID trùng khác payload, version cũ đến sau, SKU chưa map, worker dừng sau claim đều có kết quả xác định. Chứng minh ghi inbox và job không thể lệch nhau. |
| Chứng từ | PDF có font tiếng Việt, tổng và ngày khớp snapshot dù đổi SKU/giá. Người thiếu quyền không tải được. Render retry không tạo hồ sơ đúp. |
| Hóa đơn điện tử | Sandbox có thành công, lỗi dữ liệu, timeout sau khi đối tác nhận và callback gửi lại. Kiểm tra một hóa đơn gốc cho cùng chứng từ và thử tải PDF/XML. |
| Phân quyền | Mỗi vai trò bị chặn khi gọi trực tiếp API ngoài quyền, gồm tải file, hoàn thành, hủy, sửa giá vốn và phát hành. |
| Báo cáo và UI | Đầu kỳ + nhập − xuất + điều chỉnh khớp cuối kỳ. Có kiểm thử phân trang, giữ bộ lọc, thao tác bàn phím, trạng thái tải/lỗi/rỗng và preview chứng từ. |

Test đơn vị tập trung vào chuyển trạng thái, tiền, giá vốn và số lượng. Test tích hợp dùng PostgreSQL thật cho lock và migrations, khởi động giao dịch đồng thời bằng hai kết nối độc lập. E2E Playwright kiểm các luồng qua giao diện và mô phỏng nhà cung cấp. Test sandbox chính thức là cổng phát hành HĐĐT riêng.

### 9.2 CI/CD và rollback

1. Mỗi PR chạy cài lockfile, lint, typecheck, test đơn vị/tích hợp, migrate DB trống, kiểm OpenAPI, build tệp/container, quét secret/phụ thuộc và chạy E2E luồng chính. Test migration thêm trên bản snapshot staging đã ẩn danh nếu thay schema đang dùng.
2. Tạo ảnh có tag commit và bản phát hành bất biến. Deploy cùng ảnh qua staging trước. Sau đó kiểm chứng backup, chạy migration bằng một job riêng có quyền DDL, rollout API/web/worker, chạy smoke test và theo dõi cảnh báo trước khi bật tích hợp.
3. Schema tiến bằng **expand → backfill → switch → contract**. Thay đổi phá vỡ tương thích chờ ít nhất một đợt triển khai có xác nhận. API/worker cũ và mới phải đọc được schema trong giai đoạn rollout, đồng thời job có version để worker cũ có thể bỏ qua loại payload chưa hỗ trợ. Riêng worker phát hành HĐĐT, khi sự cố cần tạm dừng loại job gửi và đối soát những job đã gửi trước khi mở lại.
4. Rollback ứng dụng về ảnh trước nếu schema còn tương thích. Với sự cố dữ liệu, khôi phục PITR sang instance riêng, đối chiếu tồn, đơn, file và hóa đơn đã phát hành rồi mới quyết định chuyển. Khôi phục DB không đảo được tác động đã gửi cho nhà cung cấp. Đối chiếu theo khóa tham chiếu bên ngoài trước khi cho worker gửi lại.

### 9.3 Giám sát và backup

- API: p95 theo endpoint, tỷ lệ 5xx, pool saturation, DB lock wait, slow query. Worker: heartbeat, backlog, tuổi job đầu hàng, tỷ lệ retry/dead-letter, thời gian render. Nghiệp vụ: lệch tồn, đơn thiếu mapping, HĐĐT cần đối soát, tệp thiếu.
- Log có request ID và job ID chung qua API/worker. Cảnh báo HĐĐT cần đối soát đến người có trách nhiệm kế toán. Runbook ghi cách tạm dừng job, xem inbox, retry có kiểm soát và chuyển hàng lỗi.
- Tự động backup PostgreSQL và bật PITR theo mục tiêu đã chốt. Bật versioning hoặc chính sách khôi phục bucket phù hợp. Diễn tập restore database, file và thông tin xác thực cần thiết. Đo RPO/RTO thực và kiểm tra khả năng đối soát sau khôi phục.

## 10. Quyết định dài hạn

| ADR | Lựa chọn hiện tại | Đánh đổi và thời điểm xem lại |
|---|---|---|
| 001 — Kiến trúc ứng dụng | Modular monolith, API và worker độc lập | Một transaction xuyên phiếu/đơn/tồn giúp dễ kiểm chứng tính nhất quán. Ranh giới module phải được giữ bằng interface và lint. Tách dịch vụ chỉ khi một miền cần đội sở hữu riêng, yêu cầu cô lập riêng hoặc có tải buộc phải mở rộng độc lập. Tách render trước khi cân nhắc tách tồn kho. |
| 002 — Giao diện | React SPA + REST | Màn hình quản trị nội bộ phù hợp build tĩnh và proxy cùng origin. Xem lại SSR nếu sau này có sản phẩm công khai cần SEO. |
| 003 — Hàng đợi | PostgreSQL + worker | Giảm số dịch vụ vận hành, nhưng đội phải chịu trách nhiệm lease, retry, theo dõi và dọn lịch sử. Chuyển sang queue được quản lý khi lag hoặc tải DB vượt mục tiêu dù đã tối ưu. |
| 004 — Tổ chức và kho | Một doanh nghiệp trên mỗi triển khai, một kho hoạt động P0 | Vẫn lưu `warehouse_id` trên mọi nghiệp vụ kho để có đường mở rộng. Khi thêm kho, cần quyền theo kho, địa điểm đặt hàng, chuyển kho và đối soát. Nếu làm SaaS đa doanh nghiệp, đó là dự án tách dữ liệu, vai trò, bí mật, file và audit trước khi nhận khách thứ hai trên cùng hệ thống. |
| 005 — Số dư và lịch sử | Sổ biến động bất biến đi cùng số dư cập nhật đồng bộ | Đọc nhanh và vẫn có đường đối soát. Cần test thứ tự khóa, replay và giới hạn sai lệch. Khi báo cáo đọc nhiều, ưu tiên projection/read replica rồi đo độ trễ dữ liệu. |

## 11. Thứ tự dựng và quyết định cần chốt

| Chặng | Đầu ra có thể nghiệm thu |
|---|---|
| 0 — Scaffold | Repo theo cấu trúc mục 4, môi trường local, CI, auth, migrations và audit cơ bản. Một lần checkout mới chạy được theo README. |
| 1 — Kho | Danh mục, nhà cung cấp, tồn/sổ kho, nhập nháp/hoàn thành, PDF phiếu nhập và kiểm kho có phát hiện xung đột. |
| 2 — Đơn | Đơn mẫu/thủ công, đối chiếu SKU, giữ, xuất, hủy trước xuất, phiếu bán và báo cáo nhập–xuất–tồn. |
| 3 — Tích hợp | Webhook, đối soát và hàng lỗi chạy với simulator. Sau khi có website nguồn, thêm adapter theo hợp đồng đã thống nhất. |
| 4 — HĐĐT và nghiệm thu | Kết nối sandbox, phát hành/tra cứu/tệp, phân quyền và giám sát. Diễn tập backup/rollback và người dùng duyệt bộ tình huống trước khi mở production. |

- **Chốt trước khi hoàn thiện lõi kho:** đơn vị có cho số lẻ, lô/hạn sử dụng có là P0, giá vốn bình quân hay phương pháp khác, hàng trả/hủy sau khi đã xuất. Mặc định đề xuất giữ khi xác nhận, trừ khi xuất, xuất toàn bộ trong P0.
- **Chốt trước khi nối website nguồn:** cơ chế ký, version sự kiện, mapping SKU, giao nhận, quyền sửa đơn theo từng trạng thái, đồng bộ tồn và quy trình xử lý khi SKU thiếu hoặc nguồn gửi thanh toán muộn.
- **Chốt trước khi đóng luồng hóa đơn:** mẫu PDF nội bộ, thông tin pháp nhân, nhà cung cấp HĐĐT, điều kiện phát hành, quy trình điều chỉnh/thay thế và thủ tục vận hành khi đối tác lỗi.
- **Chốt trước khi triển khai:** hạ tầng, vùng lưu dữ liệu, tải thực, thời gian lưu bản ghi và mục tiêu khôi phục.

Tài liệu này đủ để bắt đầu scaffold và làm lát cắt sản phẩm → nhập kho → số dư → PDF. Các giả định chưa được khách duyệt được ghi rõ để đội có thể triển khai phần nền mà vẫn điều chỉnh đúng nghiệp vụ trước khi dùng dữ liệu thật.
