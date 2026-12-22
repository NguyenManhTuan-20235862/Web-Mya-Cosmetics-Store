# Chặng 146 · DB-06 — Tối ưu tìm kiếm 10.000 SKU

Ngày 22/12/2026 · Baseline `7561685`, worktree `feature/store-platform-readiness`. Chỉ dữ liệu tổng hợp trên PostgreSQL 18 local riêng, ICU vi; không tác động production.

## Phạm vi và phương pháp

- Benchmark HTTP Fastify inject vào **API thật** GET /api/v1/product-catalog, cookie session fixture, `includeFilters=true`, `includePrimaryImage=true`, kích hoạt bộ đọc booking thử; tính từ lúc gọi API tới khi nhận đầy đủ body (bao gồm kiểm quyền, truy vấn và tuần tự hóa; không bao gồm mạng/paint trình duyệt).
- Fixture 10.000 SKU, 100 nhóm sản phẩm × 4 SKU, SKU đơn, 2 tầng nhóm hàng, thương hiệu, tồn 0–15, giá hoặc null, một số hàng ngừng bán/không gán đơn vị, ghi chú, yêu thích. Có chuỗi NFC/NFD, barcode case-sensitive và ký tự LIKE literal. Dữ liệu không sao chép từ Origin/KiotViet.
- 2 lượt warmup, baseline 15 lượt/kịch bản; final 30 lượt/kịch bản (480 lượt đo, p95 nearest-rank). 16 payload hash SHA-256 khớp baseline tuyệt đối; timezone fixture cố định Asia/Bangkok. Có cả Staff không quyền giá bán. Benchmark không đo mạng, lưu trữ ảnh thật hay tải đồng thời của production, không đại diện đầy đủ các liên kết thật.
- EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) của SQL được capture từ chính API. Không ép enable_seqscan, không thay đổi tham số planner. Nhóm 100 dòng có thể scan nhỏ; dùng B-tree liên kết products_product_group. Từ khóa ngắn không có trigram hữu ích vẫn scan, bảo toàn kết quả.

## Kết quả đo (ms)

| Kịch bản | SKU khớp | p95 trước (15) | p95 sau (30) | Max sau | EXPLAIN execution sau | Chỉ mục/plan chính sau |
|---|---:|---:|---:|---:|---:|---|
| SKU exact | 1 | 101.21 | 37.51 | 40.08 | 8.74 | GIN products |
| Barcode exact | 1 | 85.41 | 35.94 | 36.95 | 8.48 | GIN products |
| Barcode lowercase | 0 | 101.10 | 35.02 | 38.15 | 3.66 | GIN products |
| Vietnamese folded | 1 | 94.52 | 39.29 | 78.42 | 9.92 | GIN products |
| Vietnamese NFC uppercase | 1 | 90.96 | 38.56 | 39.13 | 10.63 | GIN products |
| Group name only | 4 | 104.24 | 97.18 | 124.22 | 28.79 | B-tree group→SKU |
| CodeName | 1 | 129.84 | 20.65 | 20.76 | 4.03 | GIN products |
| Notes | 1 | 106.34 | 11.36 | 11.76 | 2.15 | GIN products |
| Broad named query | 1847 | 117.05 | 57.56 | 68.54 | 33.36 | B-tree group→SKU |
| Literal wildcard | 1 | 86.27 | 35.92 | 39.59 | 23.36 | scan + PK |
| Mark only | 0 | 45.38 | 12.96 | 13.20 | 5.56 | scan + PK |
| No match | 0 | 90.83 | 9.61 | 9.86 | 0.92 | GIN products |
| One-letter broad | 7459 | 162.66 | 62.56 | 66.06 | 45.60 | scan + PK |
| All active page 2 | 9231 | 112.28 | 34.14 | 45.61 | 27.97 | scan + PK |
| Filtered stock/brand/category | 116 | 59.39 | 18.49 | 19.19 | 11.09 | B-tree brand |
| Staff hidden prices | 1 | 82.81 | 9.17 | 10.01 | 2.58 | GIN products |

**16/16 kịch bản đạt p95 <200 ms, cao nhất 97,18 ms; max chung 124,22 ms.** 16/16 hash payload giống trước thay đổi (giá, tồn, phân trang, quyền, filterOptions và SKU khớp). Đây là các số quan sát trong fixture local, không phải cam kết thời gian production.

Các lượt trung gian được ghi nhận: tạo GIN trước khi nạp 10.000 SKU khiến pending list ảnh hưởng plan, nên mô phỏng đúng migration trên dữ liệu đã tồn tại (rebuild sau seed). Nhóm 100 dòng không cần GIN, dùng chỉ mục liên kết. Lượt đầu sau tách candidate có p95 200,49 ms cho một ký tự; sau thay bằng subquery tập ID nhóm và chọn scan trước cho các bộ lọc hẹp, đo 30 lượt đạt 62,56 ms. Không bỏ kịch bản chậm hoặc ép planner.

## Thay đổi

1. Migration `065_catalog_search_trgm`: GIN nhiều cột cho raw SKU/barcode/name và biểu thức folded SKU/name/description/order_note; GIN nhóm sản phẩm folded name. Dùng advisory transaction lock khi đăng ký extension database-wide, nhận schema của extension hiện có, rollback chỉ xóa 2 index, giữ extension để không hỏng schema khác.
2. Fold đúng NFD và tập ký tự tiếng Việt đã có từ trước (bao gồm Đ/đ); literal cố định cho planner khớp index. Không dùng similarity/fuzzy, không đổi điều kiện LIKE/ILIKE, barcode vẫn phân biệt hoa/thường, escape %, _, backslash. Không đổi chế độ tìm kiếm riêng của picker nhập hàng.
3. Với từ khóa có trigram và không bị giới hạn mạnh bởi filter, UNION ID của SKU khớp và SKU thuộc nhóm khớp, dedup trước join. Từ ngắn/ký tự đặc biệt giữ predicate trực tiếp và kiểm group theo tập ID; bộ lọc brand/supplier/location/attribute/starred/unit có thể giới hạn scan trước. Các điều kiện stock, ngày, scope, total, priceSummary và sắp xếp giữ nguyên. Xuất CSV dùng chung scope.
4. Không backfill hay thay nội dung bảng sản phẩm, số dư, đơn giá, chứng từ; migration thêm index và extension, không thay API hợp đồng. Kiểm `down/up` giữ nguyên signature ID/SKU/tên/barcode/giá/tồn/giá vốn/version và payload HTTP. Ca kết hợp q/codeName/notes khớp cùng SKU, không nhân bản khi tên nhóm và SKU cùng match.

Nguồn kỹ thuật: [PostgreSQL 18 pg_trgm](https://www.postgresql.org/docs/18/pgtrgm.html), [GIN nhiều cột](https://www.postgresql.org/docs/18/indexes-multicolumn.html).

## Cách tái lập

DB bắt buộc loopback 127.0.0.1 và hậu tố `_test`; mỗi lần tạo/drop schema mới. Dùng biến `CATALOG_BENCHMARK=1` và `CATALOG_EXPECT_INDEX=1` để đo 30 lượt, kiểm threshold 200 ms và EXPLAIN bắt buộc index cho các truy vấn chọn lọc chính; chạy mặc định kiểm ngữ nghĩa/rollback với 2 lượt, không bắt thời gian theo môi trường CI khác.

`corepack pnpm exec vitest run tests/integration/catalog-search-scale.test.ts --no-file-parallelism --testTimeout 180000 --hookTimeout 120000 --reporter=verbose --disableConsoleIntercept`

## Cổng vận hành còn mở

- DBA/migration role cần quyền tạo extension pg_trgm (hoặc preinstall extension trong đúng database được cấp phép) và quyền tạo index trên schema Store. Migration tạo index **không concurrently** trong transaction, có lock ghi; đo kích thước/thời gian khóa trên staging và chọn cửa sổ phù hợp trước release. Chưa chạy trên dữ liệu thật. Rollback chỉ drop index, code mới vẫn tương thích schema không index.
- Chưa benchmark dữ liệu thật, tải nhiều máy, độ trễ WAN hay staging. Gate OPS-03/DATA-01 thuộc chặng 147; chưa nghiệm thu production.

## Hồi quy và nghiệm thu kỹ thuật local

- Benchmark kiểm 16/16 payload + 30 lượt/kịch bản + giao điều kiện/chống trùng + rollback: 3/3. Sau bổ sung ca HTTP CSV và giới hạn ANALYZE riêng schema, bộ test chặng 146 chạy 4/4 trong hồi quy.
- 14 suite integration (96/96 ca), gồm catalog/search-scale, catalog-settings/master-data, product-catalog/notes HTTP/notes filters/edit/copy/variants/list-columns, forecast, price-list, RBAC và stage-144-contract. Xuất CSV đúng tập SKU và số tồn, Staff không có trường giá bán. Các suite dùng schema migration cũ một phần cũng đạt, xác minh query không phụ thuộc cột/hàm mới khi rollback.
- Chạy lặp 4/4 ca scale trên DB thử khác locale libc C, giữ nguyên hash baseline và dữ liệu sau rollback, giảm rủi ro khác collation trong CI. Không tính thêm bốn ca này vào tổng 96 ca phân biệt.
- UI Chromium mock 17/17: tìm kiếm mã/barcode/không dấu, lọc nhóm/thương hiệu/trạng thái/tồn, ghi chú, phân trang/lựa chọn, sở thích cột và retry. Proxy ảnh/phần phụ chưa mock báo kết nối không sẵn sàng, nhưng các assertion UI đều đạt. Không coi UI mock là benchmark browser thật.
- Unit 82/82. Lint, typecheck và build đạt (cảnh báo bundle >500 kB đã có trước đó). Không thay đổi hợp đồng API. Chặng 146 đạt kỹ thuật local, chờ chủ shop nghiệm thu, chưa push/PR.
