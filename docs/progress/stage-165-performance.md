# Chặng 165.3 — TEST-08: hóa đơn và sổ quỹ

## Phạm vi, phép đo

- Baseline `d2e3b38772f1753dd63ee2aee371a0ec9cbbecd8` (main sau merge ui-leftovers, đã có `receivableVnd` theo trang). Thay đổi `d200baaea87b53ecea8ee74f8cbd235b3275b627`; không đổi migration, API contract hay công thức tiền.
- PostgreSQL 18.4 local, DB fixture độc lập tên `mya_stage164_stage165_test`, không dùng dữ liệu dev. Dùng `tests/performance/stage164.mts` và hai SQL fixture chặng 164. Kiểm tra trước mỗi run: 10.000 SKU, 5.000 khách, 30.000 POS + 10.000 hóa đơn giao, 2.000 phiếu đặt, 2.000 trả POS, 100 phiếu nhập, 50.101 phiếu quỹ, 80.000 bản in, 52.000 biến động tồn. Tồn 162.000 đúng ledger, lỗi tồn/chuỗi = 0; tiền quỹ 470.000.000đ; nợ POS 40.000.000đ trừ thu nợ 20.000.000đ còn 20.000.000đ; nợ NCC 0; chứng từ mua, thu tiền/COD/phí/hoàn trả khớp.
- Mỗi p95 bên dưới dùng 30 mẫu HTTP `app.inject` sau 1 lượt warm-up, API/auth/transaction/PG thật; SHA-256 toàn payload giữ cả thứ tự trang, trường tiền/dòng tổng, count. Không có mock kết quả hay nới thời gian. Máy có tải nền dao động, ghi lại các phép đo thay vì bỏ qua số vượt mốc.

## Chẩn đoán và sửa

**Hóa đơn:** sau ui-leftovers, `kem duong` khớp 20.000 hóa đơn. Baseline EXPLAIN tự nhiên aggregate 322,859ms, chi tiết trang 3,266ms (lần đầu); EXPLAIN dưới tải nền một lần khác aggregate 1.658,766ms, có scan lặp line snapshot và số nhóm tiền/tiền hàng lớn. Đường broad đã vượt ngưỡng probe 1.000; nay dùng đúng tập match CTE cho cả nhóm tiền và gross, dùng một CTE materialized đã lọc chung để lấy keys và tính tổng thay vì chạy join tìm hàng lần hai. Phân trang xong mới đọc chi tiết và còn phải thu. Nhánh tìm chọn lọc và danh sách thường giữ logic cũ. EXPLAIN chẩn đoán sau sửa: aggregate 241,567ms, chi tiết 2,181ms; không phải p95. Hai biến thể CTE trung gian không đạt hoặc chậm hơn, đã bỏ.

**Sổ quỹ:** trang sâu trước đây giải toàn bộ join trước offset; EXPLAIN chẩn đoán có 567,032ms cho truy vấn trang và 205,074ms planning (lượt tải nền cao). Biến thể CTE page keys vẫn bị optimizer hash join cả 50k dòng vào 20 keys (180,659ms execution); sửa thành hai truy vấn trong cùng transaction repeatable-read: lấy ID trang theo điều kiện, thứ tự cũ, rồi mới ghép dữ liệu chi tiết theo `id = any(keys)`. Bộ lọc chỉ cần bảng phiếu và metadata khi lọc note; các FK bắt buộc và join tùy chọn một-một bảo toàn cardinality. Đếm và tổng filtered dùng một aggregate, giữ đúng nguyên tắc loại cặp phiếu đảo/cancelled khỏi tiền tổng, nhưng vẫn tính đếm. KPI quỹ độc lập với bộ lọc, export không đổi; tắt JIT cục bộ cho transaction list, không cấu hình DB toàn cục.

## Kết quả 30 lượt trên thay đổi độc lập (trước tích hợp quyền 165.1)

| Ca đo | p95 baseline (ms) | p95 sau (ms) | p50 sau | Max sau | Tổng số dòng | SHA-256 trước/sau |
|---|---:|---:|---:|---:|---:|---|
| invoice broad product | 670,39 (lần đầu 840,04) | 473,10 | 265,25 | 587,55 | 20.000 | `ce847ec3403bf1dd102156dff264c72ae2775ed4fed61f363431dab6af8548a6` |
| cash deep | 543,09 | 119,83 | 85,44 | 120,80 | 50.101 | `88985c1ef1f44d03a5dd1fa46852ae2495f8d702deaa830b310fe80cf4418460` |

Hai ca **đạt mốc p95 <500ms trên thay đổi độc lập**; cần kiểm lại bản tích hợp quyền. 6 ca chẩn đoán 2 lượt so payload: broad Staff, broad giao + ngày, broad phương thức CASH, broad trang rỗng, broad trang sâu và quỹ trang rỗng đều SHA-256/count giống baseline; không dùng 2 mẫu để kết luận p95. Trước đó 18 ca (14 hóa đơn/4 quỹ) đã có baseline 30 lượt. Ca tìm khách trong hóa đơn có lần baseline p95 1.219,19ms dưới tải nền; không coi đó là đạt mốc. Không có điều kiện CI timing bắt buộc.

Lệnh tái lập: từ `apps/server`, đặt `TEST_DATABASE_URL` tới DB riêng theo README chặng 164. Chạy `node --import tsx ../../tests/performance/stage164.mts --seed --group=all` chỉ khi DB trống; sau đó `--case=invoice broad product|cash deep` (quote nguyên đối số theo shell) và `--out`, `--compare` tương ứng. Không chạy benchmark đồng thời với UI/E2E/PG nặng; không dừng tiến trình hoặc stack dev của cửa hàng.

## Lượt chạy 46 ca sau tích hợp 165.1 và 165.2

Commit thực chạy `399497964fbc42ee88aa11f0b71bd20ceb5ef415` (đã cherry-pick 165.3, migration 113 đã `Up Success` trên fixture cũ). SHA đầu/cuối giống nhau. Hai nhóm `--group=search` (19 ca) và `--group=other` (27 ca), đủ 30 lần/ca, tất cả request thành công, không có `CASE_ERROR`. Kết quả **45/46 đạt p95 <500ms**, riêng lọc khoảng nợ khách vượt mốc (**1.128,25ms**, p50 593,21ms; đây không thuộc hai query cần sửa của chặng 165.3). Hai mục chính đều đạt: broad hóa đơn 271,04ms (p50 213,62; max 366,13) và sổ quỹ sâu 59,99ms (p50 54,10; max 64,35). Cả 18 baseline của 2 thư mục (bao gồm Staff quyền cũ không được tự cấp quyền mới) có cùng digest/count toàn payload; 28 ca còn lại chỉ đo p95, không có baseline 165 cho từng ca để khẳng định before/after. Không tuyên bố tất cả danh sách đạt hoặc kết quả quyền mới Staff đã được benchmark. Quyền mới có test nghiệp vụ riêng.

| Ca đo | Count | p95 trước (ms) | p95 tích hợp (ms) | Kết luận |
|---|---:|---:|---:|---|
| invoice first | 40000 | 278.06 | 332.99 | Đạt / SHA khớp |
| invoice deep | 40000 | 417 | 288.34 | Đạt / SHA khớp |
| invoice accented | 4 | 52.11 | 57.56 | Đạt / SHA khớp |
| invoice folded | 4 | 66.69 | 48.02 | Đạt / SHA khớp |
| invoice broad product | 20000 | 670.39 | 271.04 | Đạt / SHA khớp |
| invoice literal wildcard | 0 | 215.08 | 133.93 | Đạt / SHA khớp |
| invoice staff own | 10000 | 49.74 | 78.37 | Đạt / SHA khớp |
| invoice staff product | 0 | 16.34 | 16.3 | Đạt / SHA khớp |
| invoice staff matching product | 4 | 19.63 | 18.74 | Đạt / SHA khớp |
| invoice paid method | 28000 | 314.23 | 235.86 | Đạt / SHA khớp |
| invoice returned | 2000 | 203.55 | 138.27 | Đạt / SHA khớp |
| invoice customer | 8 | 1219.19 | 327.75 | Đạt / SHA khớp |
| invoice multi creator/product | 4 | 46.35 | 33.27 | Đạt / SHA khớp |
| invoice date and status | 822 | 70.2 | 70.14 | Đạt / SHA khớp |
| return selective | 4 | — | 30.74 | Đạt |
| return first | 2000 | — | 41.54 | Đạt |
| return deep | 2000 | — | 48.15 | Đạt |
| return product | 2000 | — | 251.86 | Đạt |
| return folded | 0 | — | 21.37 | Đạt |
| booking first | 2000 | — | 19.03 | Đạt |
| booking deep | 2000 | — | 28.01 | Đạt |
| booking product | 2000 | — | 28.58 | Đạt |
| booking staff | 2000 | — | 15.31 | Đạt |
| booking payment filter | 0 | — | 15.95 | Đạt |
| shipment first | 10000 | — | 25.53 | Đạt |
| shipment deep | 10000 | — | 49.75 | Đạt |
| shipment code | 1 | — | 108.54 | Đạt |
| delivery overview | 822 | — | 13.91 | Đạt |
| cash first | 50101 | 192.96 | 85.11 | Đạt / SHA khớp |
| cash deep | 50101 | 543.09 | 59.99 | Đạt / SHA khớp |
| cash receipt/category | 3123 | 128.99 | 42.44 | Đạt / SHA khớp |
| cash note filter | 20000 | 232.59 | 65.26 | Đạt / SHA khớp |
| customer first | 5000 | — | 62.84 | Đạt |
| customer deep | 5000 | — | 43.33 | Đạt |
| customer text | 1 | — | 71.86 | Đạt |
| customer debt range | 250 | — | 1128.25 | Chưa đạt |
| customer staff | 5000 | — | 57.98 | Đạt |
| customer invoice filter | 1 | — | 175.82 | Đạt |
| receipt first | 100 | — | 47.2 | Đạt |
| receipt product | 1 | — | 331.09 | Đạt |
| stock ledger | — | — | 59.1 | Đạt |
| products first | 10000 | — | 163.7 | Đạt |
| products deep | 10000 | — | 132.35 | Đạt |
| products folded | 1 | — | 32.77 | Đạt |
| products staff folded | 1 | — | 29.58 | Đạt |
| POS folded | 1 | — | 60.42 | Đạt |

### SHA-256 toàn payload trước/sau (18/18 khớp)

| Ca đo | SHA-256 |
|---|---|
| invoice first | `ce8da0c0a5be7ea7cfcdf21c9f0452940e7f95e7fec71dcad5f997ed87c4bf90` |
| invoice deep | `2becdbe86c6db2464af0be641e72a9e5a97e694d3a32875e2301f7cd9cc0a331` |
| invoice accented | `5d76a2fb8cfb6b385f6f5de8f585387e0bfc82745b21c6c5ac81bdffd3619e8d` |
| invoice folded | `5d76a2fb8cfb6b385f6f5de8f585387e0bfc82745b21c6c5ac81bdffd3619e8d` |
| invoice broad product | `ce847ec3403bf1dd102156dff264c72ae2775ed4fed61f363431dab6af8548a6` |
| invoice literal wildcard | `602e6973d1c9fb210bee83dfc6b79361777aaa23f9a7335e60810da3edd61d68` |
| invoice staff own | `e273ac67dac47b6f128c7a1831702b742314558a7a1ab99d8bd03a86e66738f6` |
| invoice staff product | `ad45e54e740eac860034383dda7b21c2cb7d80bcbffe51564dedc58b5eca98ba` |
| invoice staff matching product | `f4fcdf92ea34bad4718cb2c65d89a119094fe6145c04409532ceefd3d826d845` |
| invoice paid method | `02c80c7e53110995b42fd10581d196a3e8c4bf5b061aaf57367d9d12247e081d` |
| invoice returned | `40e9a63c4f295ba56bf60f95e10afc86e41c3b4f0da5def53813b3dd547c2893` |
| invoice customer | `7cb4be7ba5379c4e8cf8a3e52bb40108b6ca7b480fa5c83caab8eb97adea31d0` |
| invoice multi creator/product | `5d76a2fb8cfb6b385f6f5de8f585387e0bfc82745b21c6c5ac81bdffd3619e8d` |
| invoice date and status | `e0a80643382f188c85abb126235a93be12c1a4467097fcbe585943d1d6b2435f` |
| cash first | `9971c91fd7517a8699669196abce5c15e771c1eecf82a773efde55184607766f` |
| cash deep | `88985c1ef1f44d03a5dd1fa46852ae2495f8d702deaa830b310fe80cf4418460` |
| cash receipt/category | `89fd1517787d0543a90e496ce67a66cd7840c7e72650d3925261162b4c01f1a7` |
| cash note filter | `80fe367dc94d96c6823be57e683e62ec1472bb6938850e266137579accbd0eee` |

Phạm vi số đo là fixture local, không đo staging/production. Không sửa công nợ hoặc nới ngưỡng. Chặng 165.3 chưa đạt toàn bộ mốc danh sách vì còn một ca lọc nợ khách. Người dùng review và quyết định xử lý tiếp.

## Kiểm lại riêng lọc khoảng nợ khách

Sau tích hợp sửa phạm vi quyền/Swagger, SHA `ae453f734327461fe5b902bdd5cbc82580c0f02a` đầu/cuối không đổi. Tạm dừng build/browser/integration của các tác vụ triển khai để đo 30 lượt HTTP: p95 **607,37ms**, p50 446,76ms, max 613,80ms, count 250; toàn payload SHA `7f7bf32a9d8ec00f17ef2d43021e1603496b6c02bf946507a31625d5d4a08af3` đúng lượt đầu (1.128,25ms). Cả hai lần đều vượt 500ms. EXPLAIN natural, JIT off giống transaction nghiệp vụ: câu lấy ID qua grouped balance 444,194ms execution + 11,443ms planning; ghép chi tiết trang 7,764ms execution + 19,249ms planning. EXPLAIN không thay cho p95. So diff `d2e3b38..ae453f7`: `customer-ledger-query.ts` giữ nguyên, `customers.ts` chỉ thêm so số điện thoại chuẩn hóa trong nhánh `if (input.q)`; case debt range không có `q`, không chạy nhánh này. Không có bằng chứng chính query/công thức nợ bị thay đổi trong chặng 165. Đóng cửa sổ benchmark cho phép các bộ test khác chạy tiếp, không tự mở rộng việc sửa truy vấn nợ ngoài hai vị trí ghi ở plan.
