# Mya Cosmetics Store

## Phạm vi dự án

- Web React/Vite ở `apps/web`. NestJS API và worker ở `apps/server`. Dùng client sinh từ OpenAPI ở `packages/api-client`.
- Đọc nghiệp vụ theo thứ tự ưu tiên:
  1. [ADR](docs/adr/) — quyết định đã chốt, thắng mọi tài liệu khác.
  2. [Đối chiếu Pending với ADR](docs-spec/08-system-review/System_Pending_Resolution_v1.0.md) — cách đọc chữ "Pending" trong Screen Spec.
  3. [Decision Log](docs-spec/07-management/decision-log.md) và [System Functional Baseline](docs-spec/08-system-review/System_Functional_Baseline_v1.0.md) (SFB-01–10).
  4. Screen Spec, business rule và AC/TC trong [docs-spec](docs-spec/).
  5. Checklist tiến độ trong [docs/progress](docs/progress/).
- [Kiến trúc](docs/inventory-system-architecture.md) dùng cho phần kỹ thuật chung. Các mục giữ hàng, đơn ngoài qua webhook và HĐĐT trong tài liệu đó đã bị ADR thay thế. [Đặc tả khảo sát KiotViet](docs/kiotviet-inventory-spec.md) chỉ còn là tài liệu lịch sử.
- Phạm vi go-live theo [ADR 0006](docs/adr/0006-go-live-scope.md): 32 màn ghi thật, 5 màn bản tối thiểu, 7 màn hoãn. Bán tại quầy và đơn website (thành Phiếu đặt) đều xử lý trong Store. Không có Kênh bán, lô/HSD, HĐĐT.
- Dùng mã nguồn và test để xác nhận phần đã triển khai. Hiện có đăng nhập, danh mục hàng hóa, nhập kho, thẻ kho và PDF phiếu nhập; các module còn lại theo lịch dự án. Các màn xem thử (component `*Preview`, dữ liệu `*-preview-data.ts` trong `apps/web/src/features`: sổ quỹ, khách hàng, đơn hàng, báo cáo, nhân viên…) chỉ chạy bằng dữ liệu mẫu, chưa có API; không coi là đã triển khai.
- Giao diện dùng tiếng Việt và nhận diện Mya. Mượn cách tổ chức thao tác nghiệp vụ quen thuộc từ KiotViet, như lọc cạnh bảng, xem chi tiết, lập nháp và xác nhận. Thiết kế hình ảnh và tài sản nhận diện của Mya có bố cục, kiểu chữ, biểu tượng và phong cách riêng.

## Ranh giới cần giữ

- Frontend gọi client qua `@mya/api-client`. Khi thiếu API cho một luồng mới, ghi rõ thiếu endpoint hay trường dữ liệu. Không giả kết quả lưu, hoàn thành hoặc phát hành trên UI chạy thật.
- Controller xác thực quyền, kiểm tra Origin cho lệnh ghi từ trình duyệt và validate đầu vào. Tồn chỉ ghi qua module inventory, theo transaction nghiệp vụ. Nháp không ghi tăng tồn. Hoàn thành lặp lại không tăng lần hai.
- Giữ một hợp đồng API tại `docs/openapi.yaml`. Quy trình cập nhật và cách xem ở [Swagger](docs/swagger.md). Sinh lại client từ spec nếu hợp đồng đổi. Không sửa tay file generated.
- PDF phiếu nhập đọc từ snapshot đã chốt. Lưu tệp qua adapter S3. Chỉ trả PDF khi sẵn sàng và người gọi có quyền.

## Báo tiến độ trước và trong khi triển khai

- Trước khi sửa code, gửi checklist trong chat chính. Dùng tên màn hình làm tiêu đề lớn (ví dụ **Danh sách hàng hóa**) và liệt kê từng phần cần làm để hoàn thành phạm vi đã chốt của màn đó. Nếu đợt này chỉ làm một số phần, ghi rõ phần đang làm và phần để lượt sau.
- Đánh dấu hạng mục đang làm trước khi bắt đầu. Tích `[x]` khi hạng mục đã triển khai và có kết quả kiểm chứng phù hợp. Giữ `[ ]` cho hạng mục còn dở, bị chặn hoặc đang chờ người dùng nghiệm thu, kèm trạng thái cụ thể.
- Cập nhật checklist khi chuyển hạng mục hoặc khi có kết quả kiểm chứng, thay đổi phạm vi hay vấn đề cần xử lý. Với subagent, giao việc theo các hạng mục trong checklist và tổng hợp trạng thái tại chat chính.

## Kiểm tra và review

- Đọc hướng dẫn theo thư mục, diff hoặc tệp thay đổi và caller liên quan. Xem script trước khi chạy. Môi trường kiểm thử ghi dữ liệu phải là local hoặc DB riêng hậu tố `_test`. Xin phép trước khi cài đặt, chạy lệnh có mạng, hoặc ghi ngoài vùng dự án và dữ liệu thử đã được cấp quyền.
- Kiểm tra logic, lỗi và retry, quyền và dữ liệu nhạy cảm, hiệu năng/migration/rollback, UI và accessibility, tài liệu và vận hành. Tạo test liên quan cho mã executable mới. Dùng `pnpm lint`, `pnpm typecheck`, `pnpm build` và test phù hợp với thay đổi. Xem [CI](.github/workflows/ci.yml) cho tập lệnh đầy đủ.
- Khi review, báo bằng tiếng Việt. Mỗi lỗi có mức độ, đường dẫn và dòng, tác động và cách sửa. Redact giá trị token, mật khẩu, khóa và cookie. Chỉ sửa phát hiện review khi có phê duyệt rõ ràng.
- **Blocker** gồm lỗi bảo mật có thể khai thác, lộ bí mật, mất dữ liệu, sự cố ứng dụng, build/test lỗi, thiếu migration/rollback cần thiết, thiếu test cho mã mới, lỗi accessibility nghiêm trọng hoặc thiếu log luồng quan trọng. Các rủi ro vật chất khác là **Major**, lỗi cục bộ là **Minor**. Đánh dấu **Chưa kiểm chứng** và lý do khi thiếu bằng chứng. Với review triển khai, kết luận **CHƯA ĐƯỢC DEPLOY** nếu còn Blocker hoặc thiếu kiểm chứng thiết yếu. Ghi lệnh đã chạy và kết quả.

## Bộ rule đánh số

Codex dùng chỉ mục này để đọc các tệp trong `.agents/rules/` trước khi sửa hoặc review phần tương ứng. Khi một việc chạm nhiều nhóm, đọc các rule liên quan. Số đầu tên tệp dùng để sắp xếp và tra cứu.

| Rule | Khi cần đọc |
|---|---|
| [01 · Bối cảnh dự án](.agents/rules/01-project-context.md) | Luôn đọc để xác định phạm vi hoặc trạng thái triển khai. |
| [02 · Git và bàn giao](.agents/rules/02-git-and-delivery.md) | Khi sửa repo, review hoặc bàn giao. |
| [03 · Dữ liệu thử và bí mật](.agents/rules/03-safety-and-secrets.md) | Khi xử lý dữ liệu, cấu hình và công cụ. |
| [04 · Xác minh và review](.agents/rules/04-honest-verification.md) | Khi xác minh hoặc review. |
| [05 · Backend NestJS và Fastify](.agents/rules/05-backend-nestjs.md) | Khi sửa API NestJS hoặc worker. |
| [06 · Database Kysely và PostgreSQL](.agents/rules/06-database-kysely-postgresql.md) | Khi sửa migration, tồn kho và transaction. |
| [07 · Bảo mật và RBAC](.agents/rules/07-security-rbac.md) | Khi sửa auth, vai trò, endpoint nhạy cảm hoặc tải file. |
| [08 · Kỹ thuật frontend](.agents/rules/08-frontend-engineering.md) | Khi sửa route, form, cache và xử lý API ở FE. |
| [09 · Chất lượng thiết kế frontend](.agents/rules/09-frontend-design-quality.md) | Khi sửa bố cục, hành vi giao diện hoặc accessibility. |
| [10 · Chiến lược kiểm thử](.agents/rules/10-testing-strategy.md) | Khi thêm/chỉnh test hoặc mã chạy. |
| [11 · Tài liệu và OpenAPI](.agents/rules/11-docs-and-openapi.md) | Khi sửa hợp đồng, docs, client được sinh. |
| [12 · CI và cổng chất lượng](.agents/rules/12-ci-and-quality-gates.md) | Khi sửa CI, dependency, lockfile và hạ tầng. |
| [13 · Truy cập dữ liệu và hiệu năng](.agents/rules/13-backend-data-access-performance.md) | Khi sửa query, chỉ mục, batch hoặc job. |
| [14 · Ranh giới module backend](.agents/rules/14-backend-module-boundaries.md) | Khi thêm module hoặc đổi ranh giới phụ thuộc. |
| [15 · Quan sát và vận hành backend](.agents/rules/15-backend-observability-ops.md) | Khi sửa logging, audit, vận hành hoặc runbook. |
| [16 · Tích hợp backend](.agents/rules/16-backend-integrations.md) | Khi sửa OIDC, S3 hoặc tích hợp website Origin. |

## Skill

Bản Codex ở `.agents/skills/`, bản Claude Code ở `.claude/skills/`; hai bản giữ giống nhau.

| Skill | Khi dùng |
|---|---|
| `mya-inventory-ui` | Thiết kế, triển khai màn hình nghiệp vụ. |
| `mya-stock-transaction` | Nhập, kiểm kho, xuất kho, trả hàng, thẻ kho, giá vốn, đơn vị quy đổi. |
| `mya-sales-order` | Phiếu đặt, hóa đơn/POS, vận đơn, giao hàng, trả hàng bán, thanh toán, COD, Sổ quỹ, hủy chứng từ. |
| `mya-origin-integration` | API cho Origin, nhận đơn web, outbox, đối soát. |
| `mya-openapi` | Swagger, hợp đồng REST, client sinh. |
