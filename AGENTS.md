# Mya Cosmetics Store

Phần mềm bán hàng và kho cho một cửa hàng, một kho. Tài liệu và giao diện dùng tiếng Việt; tên API và code giữ tiếng Anh.

## Cấu trúc

| Phần | Vị trí |
|---|---|
| Web React/Vite | `apps/web/src`: `app/routes.tsx` (route, quyền vào màn), `features/` (theo màn), `styles/` (token, khung trang) |
| API NestJS/Fastify và worker | `apps/server/src`: `bootstrap/controllers/` (HTTP), `modules/` (nghiệp vụ), `platform/` (DB, cấu hình, bộ đếm mã) |
| Migration | `apps/server/migrations`, đánh số tăng dần |
| Hợp đồng API và client | `docs/openapi.yaml` → `packages/api-client/src/generated.ts` (file sinh ra) |
| Test | `tests/unit`, `tests/integration` (PostgreSQL thật), `tests/ui` (API giả), `tests/e2e`, `tests/counter-e2e` |
| Website Origin | Repo riêng; Store là nguồn catalog, giá, tồn |

Đã có code chạy thật cho hàng hóa, giá, mua hàng, kiểm kho, bán hàng, giao hàng, khách và nhà cung cấp, sổ quỹ, báo cáo, nhân viên, thiết lập, mẫu in và tích hợp Origin. Muốn biết một chức năng cụ thể đã có chưa, xem route, controller và test, không suy từ tài liệu. Component `*Preview` và `*-preview-data.ts` chỉ chạy ở chế độ `products-preview` với dữ liệu mẫu; màn thật nằm cạnh đó.

Module bật theo `ENABLED_MODULES` (`goods`, `stocktake`, `sales`, `reports`, `origin`). Để trống là tắt hết; module tắt trả 404.

## Nguồn nghiệp vụ

Khi tài liệu mâu thuẫn, nguồn đứng trước thắng:

1. [ADR](docs/adr/). ADR mới sửa ADR cũ thì theo ADR mới.
2. [Đối chiếu Pending](docs-spec/08-system-review/System_Pending_Resolution_v1.0.md): cách đọc chữ "Pending" trong Screen Spec.
3. [Decision Log](docs-spec/07-management/decision-log.md) và [Functional Baseline](docs-spec/08-system-review/System_Functional_Baseline_v1.0.md) (SFB-01–10).
4. Screen Spec, business rule, AC/TC trong [docs-spec](docs-spec/).
5. [Tiến độ](docs/progress/): bàn giao và ma trận tiêu chí từng chặng.

- Tài liệu lịch sử, không dùng làm yêu cầu: [khảo sát KiotViet](docs/kiotviet-inventory-spec.md); phần giữ hàng, webhook và HĐĐT trong [kiến trúc](docs/inventory-system-architecture.md).
- Phạm vi theo [ADR 0006](docs/adr/0006-go-live-scope.md). Không có Kênh bán, lô/HSD, HĐĐT, kết nối hãng giao hàng. Mục "Hoãn" hoặc "Ẩn" không có trên UI lẫn API.
- Mục Pending chưa có quyết định: ẩn. Chỉ thiếu chi tiết giao diện hoặc kỹ thuật: tự quyết theo mẫu dùng chung và ghi vào mô tả PR. Nghiệp vụ mới không có trong tài liệu nào: dừng và hỏi.

## Ranh giới phải giữ

- Quyền được kiểm ở API cho cả đọc và ghi. Ẩn nút trên web không thay cho kiểm quyền.
- Tồn và giá vốn chỉ ghi qua `inventory`, trong cùng transaction với chứng từ. Nháp và phiếu đặt không đổi tồn.
- Lệnh ghi kho hoặc tiền gửi lặp phải trả lại kết quả cũ, không ghi lần hai.
- Số đã ghi sổ (kho, tiền, công nợ) không sửa, không xóa; chỉnh bằng chứng từ ngược.
- Web gọi API qua `@mya/api-client`. Thiếu endpoint hoặc trường thì nêu rõ, không giả kết quả trên màn chạy thật.
- Không sửa tay `generated.ts`. Không sửa migration đã vào `main`; viết migration mới.

## An toàn

- Không đưa env thật, token, mật khẩu, khóa, cookie, dữ liệu khách hay chứng từ thật vào Git, log, ảnh chụp, PR hoặc câu trả lời. Coi repo như công khai. Thấy bí mật thì báo loại và vị trí, che giá trị.
- Test có ghi dữ liệu chỉ chạy trên DB local có hậu tố `_test`. Dữ liệu dev của người dùng không phải dữ liệu test.
- Xin phép trước khi cài thêm gói, chạm hệ thống thật, deploy hoặc bật production.

## Cách làm việc

- Xem trạng thái Git và diff trước khi sửa. Giữ thay đổi không phải của mình; không định dạng hay refactor ngoài yêu cầu.
- Mỗi chặng một nhánh và một PR vào `main`; mỗi việc là một hoặc vài commit có mã việc, ví dụ `fix(163.2): …`. Chỉ commit, push, mở PR, merge khi được giao.
- Việc nhiều bước thì gửi checklist trong chat trước khi sửa và cập nhật khi chuyển hạng mục. Chỉ tích `[x]` khi có kết quả kiểm chứng; phần dở, bị chặn hoặc chờ nghiệm thu giữ `[ ]` kèm lý do.
- Code mới có test liên quan. Trước khi bàn giao, chạy kiểm tra theo skill `mya-verify`.
- Báo đúng những gì đã thấy: lệnh đã chạy và kết quả, phần chưa chạy, rủi ro còn lại. Kết quả trên máy và trên CI ghi riêng. Thiếu bằng chứng thì ghi **Chưa kiểm chứng**. Không viết "đã chạy đủ" khi mới chạy một phần.

## Review

- Chỉ sửa phát hiện review khi người dùng đồng ý. Quy trình ở skill `mya-review`.
- **Blocker:** lỗ hổng khai thác được, lộ bí mật, mất hoặc sai dữ liệu tiền/kho, ứng dụng hỏng, CI đỏ, thiếu migration/rollback cần thiết, thiếu test cho luồng tiền/kho/quyền, lỗi accessibility nghiêm trọng, thiếu log hoặc audit ở luồng quan trọng.
- **Major:** rủi ro vật chất khác. **Minor:** lỗi cục bộ.
- Review để triển khai: còn Blocker hoặc thiếu kiểm chứng thiết yếu thì kết luận **CHƯA ĐƯỢC DEPLOY**.

## Rule theo phần code

Claude Code tự nạp theo `paths`. Codex đọc rule tương ứng trước khi sửa hoặc review.

| Rule | Khi cần đọc |
|---|---|
| [backend](.agents/rules/backend.md) | API, worker, ranh giới module, log, audit |
| [database](.agents/rules/database.md) | Migration, truy vấn, transaction, chỉ mục |
| [security](.agents/rules/security.md) | Đăng nhập, quyền, endpoint, tải file |
| [frontend](.agents/rules/frontend.md) | Màn hình, form, cache, giao diện |
| [api-contract](.agents/rules/api-contract.md) | OpenAPI và client sinh ra |
| [testing](.agents/rules/testing.md) | Viết hoặc sửa test |
| [ci-ops](.agents/rules/ci-ops.md) | CI, dependency, hạ tầng, runbook |

## Skill

| Skill | Khi dùng |
|---|---|
| `mya-inventory-ui` | Dựng hoặc sửa màn hình |
| `mya-stock-transaction` | Nhập, xuất, kiểm kho, trả hàng, giá vốn, thẻ kho |
| `mya-sales-order` | Phiếu đặt, hóa đơn/POS, giao hàng, trả hàng bán, hủy chứng từ |
| `mya-money` | Thu chi, sổ quỹ, công nợ, cọc, COD, doanh thu, báo cáo |
| `mya-origin-integration` | API cho website, nhận đơn web, sự kiện, đối soát |
| `mya-openapi` | Đổi hợp đồng REST và sinh lại client |
| `mya-verify` | Chọn và chạy kiểm tra trước khi commit hoặc bàn giao |
| `mya-review` | Review PR hoặc diff |
| `mya-stage` | Viết plan chặng, merge, dọn nhánh, đóng đợt |

`.claude/` và `.agents/` giữ cùng nội dung rule và skill. Sửa một bên thì chép sang bên kia; `tests/unit/agent-config.test.ts` kiểm hai bên khớp nhau và đường dẫn còn tồn tại.
