# Chặng 4 · Danh sách hàng hóa và sổ kho · 13/12/2026

## Kết luận

**CHƯA ĐƯỢC DEPLOY**. Đạt 214/214 ca kiểm tra cục bộ. Tại chặng 4 chưa có kết quả CI, kiểm tra phụ thuộc và bản dựng triển khai. Chủ shop đã duyệt [ARC-03](../../../docs-spec/07-management/employee-permission-catalog-v0.2.md). Chủ shop đã nghiệm thu BE-02 và DB-04 ngày 13/12/2026. TEST-01 đã được chủ shop nghiệm thu tại [chặng 141](../stages-123-143/stage-141-schedule-checklist.md) sau khi [CI PR #36](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50876707308) đạt.

| Việc | Đã kiểm chứng | Giới hạn |
|---|---|---|
| BE-02 | [Ghi sổ](../../../apps/server/src/modules/inventory/post.ts#L198) khóa theo thứ tự SKU, kiểm tổng xuất, giá vốn bình quân, giới hạn trả theo dòng gốc và chống ghi lặp. Hai yêu cầu cùng xuất 2 khi còn 2 chỉ một lệnh thành công. [Ca PostgreSQL](../../../tests/integration/inventory-post.test.ts#L79) kiểm cả hoàn tác và thử lại | API hiện chỉ gọi từ nhập kho. Các nguồn khác là ca kiểm nội bộ. Thẻ kho vẫn chỉ hiện phiếu nhập |
| DB-04 | [Migration 012](../../../apps/server/migrations/012-product-units.ts) và [ca quy đổi](../../../tests/integration/receiving.test.ts#L35). Nhập 2 hộp × 6 giá 60.000 đồng/hộp tăng 12 đơn vị, giá vốn 10.000 đồng. Gửi lại không tăng thêm. Đổi hệ số khi còn nháp trả 409 lúc chốt. Sau giao dịch khóa hệ số. Đổi tên không đổi phiếu đã chốt | Đơn vị quy đổi đã cấu hình có thể dùng qua API. HH23 chờ BE-06 và giao diện. Dòng cũ giữ hệ số 1 và không suy diễn tên đơn vị |
| HH10 | [API](../../../apps/server/src/modules/catalog/products-page.ts#L124), [kiểm quyền](../../../tests/integration/product-notes-http.test.ts#L83), [UI](../../../tests/ui/catalog-business-filters.spec.ts#L51). Mặc định hàng đang bán, ADMIN xem SKU ngừng. Bán trực tiếp theo đơn vị cơ bản. Kiểm bàn phím và chiều rộng 390, 768, 1440 px | 22/44 HH. HH12 đạt 12/15 cột. API-02 còn danh mục, phiên và thẻ kho đa nguồn |
| ARC-03 | Đối chiếu 35/35 phương thức và đường dẫn từ [controller](../../../apps/server/src/bootstrap/controller.ts#L1). Chủ shop duyệt v0.2 trong chat | Chưa đổi vai trò thực tế. Chờ DB-05 và BE-03 |

## Phát hiện

Không còn lỗi Blocker, Major hoặc Minor đã biết trong phạm vi kiểm tra cục bộ của chặng 4. Các điểm sau đã sửa theo phê duyệt trong chat.

- **Major · Giao diện** — [Products.tsx dòng 240](../../../apps/web/src/features/products/Products.tsx#L240) bỏ lựa chọn Đang kinh doanh khi lọc Chưa gán đơn vị. Đã giữ trạng thái tường minh và kiểm cả URL, kết quả rỗng, SKU ngừng chỉ đọc.
- **Major · Dữ liệu** — [receipts.ts dòng 9](../../../apps/server/src/modules/receiving/receipts.ts#L9) có thể không khớp UUID viết hoa với giá trị PostgreSQL. Chuẩn hóa trước khi kiểm trùng và tìm đơn vị. [units.ts dòng 15](../../../apps/server/src/modules/catalog/units.ts#L15) nay đếm cả SKU dùng đơn vị quy đổi.
- **Minor · Hiệu năng** — [post.ts dòng 105](../../../apps/server/src/modules/inventory/post.ts#L105) truy vấn theo từng dòng nguồn và SKU. Đã gom truy vấn, giữ thứ tự khóa và kiểm tra cạnh tranh.
- **Minor · Kiểm thử** — [HH10 dòng 77](../../../tests/ui/catalog-business-filters.spec.ts#L77) phân biệt URL bỏ số trang với API gửi trang 1. [E2E dòng 48](../../../tests/e2e/receiving.spec.ts#L48) chọn đúng ô nhập nhà cung cấp khi chuyển màn. [Dòng 150](../../../tests/e2e/receiving.spec.ts#L150) kiểm cả số lượng và tên đơn vị lịch sử.

## Chưa kiểm chứng được

- [CI dòng 35–46](../../../.github/workflows/ci.yml#L35) cần kiểm tra phụ thuộc, chạy trên CI và dựng image API, worker. Chưa chạy thao tác mạng hoặc triển khai trên staging. Chưa đo tải dữ liệu shop và thời gian khóa bảng khi thêm cột tính sẵn.
- Chưa chuyển tài khoản thật hay thực thi quyền Staff mới. Chưa mở chức năng bán, trả và kiểm kho qua API. Chưa diễn tập phát lại giao dịch mới trên staging.

## Lệnh đã chạy và kết quả

| Lệnh hoặc nhóm kiểm tra | Kết quả |
|---|---|
| `git status --short`, `git diff`, `rg`, đọc mã và caller, `git diff --check` | Đối chiếu nhánh và thay đổi sẵn có. Kiểm thêm tệp mới, liên kết và danh sách route |
| `pnpm run api:generate`, `pnpm run typecheck`, `pnpm run lint`, `pnpm run build` | Đạt. Sinh lại client cho cùng mã băm |
| `pnpm run test:unit` | 25/25 |
| `pg_ctl`, `vitest run tests/integration --testTimeout 30000 --maxWorkers=4` | PostgreSQL 18 riêng hậu tố _test. 100/100 sau khi gom truy vấn, đã dừng cụm |
| `pg_dump -Fc`, `createdb`, `pg_restore --exit-on-error`, `node --import tsx src/bootstrap/migrate.ts`, `psql` | Trên bản sao chặng 3, 012 và 013 thành công. Đối chiếu mã băm số dư, 15 biến động, 15 chứng từ và trường gốc của 30 dòng nhập khớp. 21/21 SKU có đơn vị cơ bản nhận hệ số 1 và bật Bán trực tiếp. Không có dòng cũ lệch lượng |
| `playwright test --config playwright.ui.config.ts --workers=2` | Lần đầu 80/81. Một lần chạy riêng vướng cổng Vite của bộ chính. Sau sửa, HH10 đạt 3/3 và toàn bộ đạt 81/81 |
| `docker desktop start`, `docker start`, `node .local/stage3-1212/run.mjs e2e`, `docker stop`, `docker desktop stop` | Cụm cục bộ, DB và kho tệp thử riêng mỗi lượt. Hai lượt đầu 7/8, sau sửa đạt 8/8. Đã dừng ba dịch vụ thử và đưa Docker Desktop về trạng thái ban đầu |
| Đối chiếu Schedule Store.xlsx | Đã sao lưu. Công cụ xuất bản nháp báo lỗi khi thoát. Kiểm tra lại tệp xuất, chỉ chuyển 16 ô trạng thái, ghi chú, ngày ở 6 dòng vào bản gốc. Đã mở lại, kiểm từng ô và toàn bộ phần còn lại của tệp |

## Triển khai và quay lui

Dừng ghi và worker, sao lưu, phục hồi thử và đối soát trước khi nâng cấp. Áp dụng migration theo thứ tự đến [012](../../../apps/server/migrations/012-product-units.ts) rồi [013](../../../apps/server/migrations/013-inventory-posts.ts). Cột quantity_base được tính và lưu trên từng dòng cũ nên cần cửa sổ bảo trì. Triển khai đồng bộ API, worker, web. Kiểm số dư, chứng từ, giá vốn, quyền và PDF trước khi mở ghi.

Nếu kiểm tra thất bại trước khi mở ghi, phục hồi bản sao và bộ ứng dụng cùng phiên bản. Sau khi phát sinh giao dịch mới, dừng ghi và sao lưu hiện trạng. Phục hồi cô lập, đối chiếu từng khóa sự kiện và đơn vị đã chốt theo [ADR 0019](../../adr/0019-inventory-ledger.md). Không dùng bản cũ đọc số hộp như số đơn vị cơ bản. Giữ dừng ghi nếu chưa có phiên bản tương thích và chưa đối soát đủ.
