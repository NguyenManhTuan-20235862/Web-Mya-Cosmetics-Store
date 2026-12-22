# Chặng 3 · Sổ kho và Danh sách hàng hóa · 12/12/2026

Chủ shop duyệt [ARC-01](../../adr/0019-inventory-ledger.md), [ARC-02](../../adr/0020-catalog-master-data.md) và DOC-01. Bản local trên nhánh `feature/store-product-base-units`. Không chuyển dữ liệu shop.

**Nghiệm thu ngày 12/12/2026** — Chủ shop xác nhận trong chat đã nghiệm thu DB-01 (sổ kho), DB-02 (giá vốn bình quân) và DB-03 (danh mục hàng hóa). FE-02 và API-02 vẫn đang làm. HH44 còn mở.

## Kết quả đối soát

| Việc | Bằng chứng và giới hạn |
|---|---|
| DB-01 | [009](../../../apps/server/migrations/009-inventory-ledger.ts) kiểm chuỗi số dư và nguồn trước khi bỏ `reserved`. [Ca migration](../../../tests/integration/inventory-migrations.test.ts) kiểm giữ nguyên schema, số dư khi phát hiện lệch. [Thẻ kho](../../../tests/integration/receipt-history-http.test.ts) trả 100 dòng nhập gần nhất theo phiên bản, kể cả khi trùng giờ. |
| DB-02 | [010](../../../apps/server/migrations/010-inventory-cost.ts) tính lại giá vốn mỗi bước theo sáu chữ số thập phân. Ba SKU mẫu có giá cuối 110.000 đồng, 0 đồng và 0,25 đồng. [Phiếu nhập](../../../tests/integration/receiving.test.ts) kiểm ghi lặp, cạnh tranh, tồn âm đầu kỳ, tràn số và giá vốn chưa biết. Tồn dương chưa có giá vốn trả 409 và giữ nháp. |
| DB-03 | [011](../../../apps/server/migrations/011-catalog-master-data.ts) giữ ID, tên gốc trên phiếu và snapshot. [Test danh mục](../../../tests/integration/catalog-master-data.test.ts) kiểm tên trùng, chuyển cha đồng thời, xóa nhóm đang dùng, khối lượng âm và chạy lại việc gắn nhà cung cấp. Hai phiếu cùng NCC tạo đúng một cặp SKU/NCC. Phiếu nháp chưa gắn NCC cho SKU. Tên rỗng hoặc khác cách viết sau chuẩn hóa còn chờ đối soát. |
| FE-02 / API-02 | [HH07, HH10 và HH12](../../progress/product-list-checklist.md#L30). [Quyền và tham số](../../swagger.md) khớp client đã sinh. Bộ lọc mới tạm theo quyền kho hiện tại của ADMIN và WAREHOUSE. Tài khoản khác vẫn được xem danh sách theo quyền cũ. Mỗi tham số nhận tối đa 100 lựa chọn, chọn nhóm cha có hiệu lực với cả cây con. |

## Lệnh và kết quả local

- `git status -sb`, `git diff`, `rg`, `Get-Content` và `git diff --check` để kiểm thay đổi và nơi sử dụng. Có cảnh báo chuẩn hóa cuối dòng trên Windows.
- `initdb`, `pg_ctl`, `createdb`, `pg_dump -Fc`, `pg_restore --exit-on-error`, `node --import tsx src/bootstrap/migrate.ts` và `psql` trên PostgreSQL 18 chỉ ở localhost. Phục hồi bản 008 vào DB thử riêng rồi chạy 009–011. Tổng 3 SKU, tồn 36, 3 liên kết NCC. Mã đối chiếu trên ID, mã hàng, tồn, phiên bản, dòng kho, phiếu, dòng nhập, snapshot và checksum tài liệu giống nhau trước và sau. Đây là dữ liệu dựng để thử migration.
- `pnpm api:generate`, `pnpm run typecheck`, `pnpm run lint`, `pnpm run test:unit` và `pnpm run build` đạt, gồm 21 ca unit. Lần đầu pnpm gặp EPERM khi tự kiểm phụ thuộc, chạy lại bằng phụ thuộc có sẵn.
- `vitest run tests/integration --testTimeout 30000 --maxWorkers=4` đạt 88/88. Đã sửa cách test import Kysely, tách schema thử, kiểm đúng mã RESTRICT của PostgreSQL 18. Chạy lại các ca liên quan trước khi chạy cả cụm.
- `playwright test --config playwright.ui.config.ts` lần đầu đạt 77/78. Ca kéo cột thứ ba lên đầu bị đổi vị trí hai lần. Sửa để chỉ đổi khi thả, chạy riêng `catalog-filters.spec.ts` và `product-list-columns.spec.ts` đạt 4/4. Sau khi đóng đúng các tiến trình Vite thử còn giữ cổng, chạy lại toàn bộ UI trên bản cuối đạt **78/78**.
- `docker ps`, `docker run --pull never`, `node --import tsx src/bootstrap/storage-dev.ts`, bộ chạy E2E cục bộ `pm06-run.mjs` với thời gian chờ tăng và `docker stop`. Cổng mặc định bận, lần đầu dịch vụ thử khởi động chậm. Lần cuối đạt 8/8 qua Keycloak, API, web, worker và lưu PDF trên DB cùng bucket thử riêng.
- Lịch được đọc lại và đối chiếu với bản sao bằng trình đọc Excel và XML. Lượt triển khai thay đổi 21 ô ở trang Chi tiết. Lượt nghiệm thu chỉ đổi trạng thái tại I31, I38 và I40. Giữ nguyên ngày kế hoạch, công thức và cấu trúc sổ.

## Trước khi đưa lên môi trường dùng thật

1. Tạm dừng ghi. Sao lưu và thử phục hồi trên bản sao. Đối chiếu chuỗi tồn, giá nhập cũ, tên NCC cần xác minh và quyền truy cập. Không gộp tên gần giống. Kiểm riêng các phiếu có `supplier_id is null`.
2. Chạy 009–011 và thay đồng bộ API, worker và web. API cũ không thể ghi vào sổ mới. Kiểm số dư, phiên bản, giá vốn, thẻ kho, PDF và bộ lọc trước khi mở ghi.
3. Nếu kiểm tra không đạt, giữ dừng ghi và phục hồi bản trước chuyển đổi cùng phiên bản ứng dụng tương ứng. Nếu đã mở ghi, bảo toàn cả dữ liệu mới và đối soát các giao dịch phát sinh trước khi chuyển lại theo ADR 0019.
4. Chưa bật nguồn kho ngoài nhập. Ca hai lệnh cùng xuất 2 khi tồn 2 thuộc BE-02/TEST-01. HH10 cần ARC-03 và DB-04. Các luồng quản lý danh mục, ảnh, Khách đặt, dự báo và thẻ kho nhiều nguồn vẫn theo lịch. Chưa kiểm staging, CI từ xa hoặc audit trực tuyến.
