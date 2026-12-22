# Chặng 143 · Ranh giới backend và hợp đồng HTTP

Ngày 22/12/2026 · Mốc so sánh `e388fbe`. Chặng 142 đã được chủ shop nghiệm thu. Phạm vi lần này gồm ARC-04, BE-01 và API-01. Việc đối chiếu chi tiết nội dung nghiệp vụ và quyền từng API thuộc API-02 và đợt rà quyền sau SEC-02.

## ARC-04 · Phụ thuộc giữa các module

Mũi tên đi từ module dùng sang module được nhập. Sơ đồ gồm 18 thư mục hiện có trong `apps/server/src/modules`, tính cả import kiểu. Các lớp HTTP thuộc bootstrap. Nền tảng DB, lưu tệp và kiểm ảnh nằm ngoài sơ đồ.

```mermaid
flowchart LR
  booking --> areas["administrative-areas"] & cashbook
  catalog --> exports["common-export"] & identity & parties & pricing
  dashboard --> cashbook
  delivery --> booking & inventory & sales
  documents --> receiving & store["store-profile"]
  inventory --> cashbook & exports & identity
  parties --> areas & exports
  returns["purchase-returns"] --> identity & inventory & receiving & store
  receiving --> cashbook & exports & identity & inventory & store
  reports --> cashbook & exports & documents & identity
  sales --> booking & cashbook & inventory & pricing & store
  stocktake --> exports & identity & inventory
  store --> areas
```

- [Kiểm ảnh](../../../apps/server/src/platform/image-validation.ts) dùng chung cho ảnh hàng hóa, ảnh nhân viên và logo. Identity không còn nhập catalog để đọc ảnh.
- [Đọc nguồn POS cho thẻ kho](../../../apps/server/src/modules/inventory/pos-ledger-source.ts) thuộc inventory. Sales gọi inventory để ghi kho, inventory không gọi ngược sales. Truy vấn vẫn đối chiếu bút toán tiền qua cashbook.
- [Kiểm tra phụ thuộc](../../../tests/unit/module-boundaries.test.ts) duyệt các import tương đối, báo đường đi khi phát hiện chu trình và chặn module nghiệp vụ nhập bootstrap. Sơ đồ chỉ thể hiện phụ thuộc mã nguồn, không mô tả thứ tự gọi khi chạy hoặc quyền ghi bảng.
- Settings dùng store-profile, identity và catalog theo từng chức năng. Khách hàng và nhà cung cấp dùng parties. Phiếu nhập và trả nhập lần lượt dùng receiving và purchase-returns. Chưa thêm API tích hợp Origin.

## BE-01 · Phân tách HTTP

[Ứng dụng Nest](../../../apps/server/src/bootstrap/app.ts) đăng ký [20 controller](../../../apps/server/src/bootstrap/controller.ts). Từng lớp chỉ nhận các [phụ thuộc](../../../apps/server/src/bootstrap/tokens.ts) thực sự dùng. Giữ việc xác thực, kiểm Origin, điều kiện bật chức năng, phân quyền, kiểm đầu vào và mã trả về trong từng phương thức. Bộ nhớ snapshot và khóa xuất báo cáo dùng chung trong ReportsController.

Đối chiếu riêng với controller cũ trước khi xét thay đổi OpenAPI. Có 211 cặp phương thức và đường dẫn duy nhất ở cả hai bản. Nội dung từng phương thức, decorator và hàm hỗ trợ được so trực tiếp khi tách. [Ca tích hợp](../../../tests/integration/rbac.test.ts) đối chiếu các route Fastify đăng ký với hợp đồng, gồm tên tham số, bỏ HEAD tự sinh.

## API-01 · Hợp đồng

Giữ OpenAPI 3.0.3. [Đặc tả](../../openapi.yaml) dùng nullable và enum tương thích với phiên bản này. Bổ sung năm GET đã có trên server cho đăng nhập, callback, tài khoản, kiểm tra sống và sẵn sàng. Giữ POST đăng xuất. [Kiểm thử hợp đồng](../../../tests/unit/openapi-contract.test.ts) kiểm kiểu, tham số đường dẫn, phiên và các điểm vào công khai. [Client](../../../packages/api-client/src/generated.ts) sinh lại từ spec.

## Checklist nghiệm thu

- [x] **ARC-04 · dòng 45** — Đã lập sơ đồ, áp dụng khi tách controller và kiểm tra không có vòng giữa các module.
- [x] **BE-01 · dòng 32** — Đã so sánh bằng TypeScript AST. Giữ nguyên cả 220 thành viên ngoài hàm tạo, gồm 211 phương thức HTTP. Kiểm thử tích hợp và E2E đạt trong phạm vi chạy bên dưới.
- [x] **API-01 · dòng 34** — Khớp 211/211 route khi khởi tạo Fastify. Đặc tả qua sáu quy tắc Redocly về cấu trúc, tham chiếu, đường dẫn và tham số. Sinh lại client hai lần cho kết quả giống nhau.
- [x] **Chủ shop nghiệm thu** — Ngày 22/12/2026, chủ shop đã nghiệm thu ARC-04, BE-01 và API-01. Schedule ghi nhận 55/170 việc đã nghiệm thu (32,35%), 1 chờ nghiệm thu (BE-05), 80 đang làm và 34 chưa bắt đầu. Còn 6 việc trễ theo hạn gốc.

## Lệnh và kết quả cục bộ

| Kiểm tra | Kết quả |
|---|---|
| `git status`, `git diff`, `rg`, đối chiếu TypeScript AST và `git diff --check` | Đã rà thay đổi và các nơi nhập lại thư viện kiểm ảnh, truy vấn nguồn POS và danh sách controller. Không có lỗi khoảng trắng. |
| `openapi-typescript`, `tsc --noEmit`, `tsc -p apps/server`, ESLint | Kiểu server, web, client và build server đạt. Đã bỏ hai import thừa sau khi tách lớp. ESLint đạt trên backend và các tệp kiểm thử liên quan. |
| `vitest run tests/unit` | 78/78 ca, 20 tệp. |
| `vitest run tests/integration --no-file-parallelism --testTimeout 60000 --hookTimeout 90000` | 290/290 ca, 53 tệp, PostgreSQL 18 cô lập và bật kiểm logo/PDF. Lần đầu khởi tạo dữ liệu Kiểm kho vượt 10 giây. Lần chạy lại tăng thời gian chờ của lệnh thử, giữ nguyên cấu hình dự án. |
| Playwright Chromium với Keycloak và RustFS thử | 19 đạt, 26 bỏ qua theo cấu hình bộ chung. [Ca Kiểm kho](../../../tests/e2e/stocktake-workspace.spec.ts#L106) từng hết thời gian chờ. Đã kiểm số đếm 2 trên đúng dòng SKU và đợi nút xác nhận khả dụng trước khi gửi. Chạy lại trên DB mới có bật kiểm logo. |
| Playwright theo bộ dữ liệu riêng | Bảng giá 1, quyền Staff 1, giao hàng 1, trả hàng và báo cáo 5, nhân viên 1. Tổng 9 ca đạt. Đã đợi Keycloak thử khởi động trước khi chạy lại ca nhân viên. Không coi 9 ca này là kiểm chứng toàn bộ 26 ca bỏ qua. |

Dùng các tệp thực thi Node đã cài, PostgreSQL thử riêng và Docker Compose dự án mya143check. Chỉ dùng image có sẵn. Đã dừng và dọn các dịch vụ, DB và volume thử của chặng này. Docker Desktop đã trở lại trạng thái tắt.

## Phạm vi vận hành

Không đổi schema, dữ liệu nghiệp vụ, biến môi trường, giao diện hay cờ chức năng. Không cần migration mới. Nếu phải quay lui, dùng lại bản API và client trước chặng 143 cùng nhau. Không áp dụng thao tác quay lui DB. Chưa triển khai lên môi trường thật.
