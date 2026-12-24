# Chặng 164.1 — TEST-08: kết quả hiệu năng trên dữ liệu mẫu

## Phạm vi và bằng chứng dữ liệu

- Store main trước sửa: `854a10d169f58d28df24fe45f988f62b486b4832`. DB PostgreSQL 18.4 riêng, cổng loopback 55464, `mya_stage164_perf_test`. Không dùng dữ liệu thật/dev. Có tải máy thay đổi vì các nhóm test khác (Docker/Chromium) và dev đang chạy; số đo là số quan sát thật, không phải SLO production.
- Dữ liệu SQL kiểm chứng: **10.000 SKU, 5.000 khách, 30.000 hóa đơn POS + 10.000 giao hàng, 2.000 phiếu đặt, 2.000 trả POS, 100 phiếu nhập, 50.101 phiếu quỹ, 52.000 chuyển động kho**. Tồn 162.000 = tổng biến động, 0 sai tồn/phiên bản theo SKU; 0 lỗi chuỗi biến động.
- POS 300.000.000 = tiền thực thu trực tiếp 260.000.000 + phải thu 40.000.000; đã thu nợ 20.000.000, còn 20.000.000. Giao 120.000.000 = COD gộp 120.000.000, phí hãng 10.000.000 ghi riêng; trả POS 20.000.000 khớp chi 20.000.000. Nhập 200.000.000 khớp chi nhập −200.000.000; bổ sung đủ 100 cặp payable/payment nguồn thực từ phiếu nhập và voucher (net nợ NCC 0), 100 snapshot phiếu nhập PENDING và giá mua; không thay đổi nguồn tiền/tồn. Quỹ chốt 470.000.000.
- 40.000 snapshot hóa đơn × 2 định dạng, được dựng SQL set-based từ sổ nguồn để tránh callback in lặp trên nhiều chục nghìn bản ghi trong một transaction. Mẫu POS nợ/có thu/trả và giao khớp hàm capture thật (không tạo revision), các trigger capture tạm tắt chỉ ở fixture đã bật lại trước đo; không tắt kiểm tra tiền, nợ, tồn. Không giả tệp PDF READY.
- Script: `tests/performance/stage164.mts` và hai file SQL kèm README. Đo HTTP thực qua controller/session/quyền và PostgreSQL bằng `app.inject`, 30 lượt tuần tự sau warm-up/trường hợp. Không ép index. SHA-256 toàn payload ổn định (trừ trường thời gian/ID snapshot do thiết kế), 9 trường hợp trước–sau đầy đủ SHA và số dòng bằng nhau. Các trường hợp khác không có 30 lượt trước thì ghi “—”, **không giả đã có baseline**.

## Kết quả 30 lượt trước/sau (lần chạy rộng trên mã `1118620` + 111)

Đơn vị ms. 47/51 trường hợp hoàn thành 30 lượt ở lần rộng; 43 danh sách/tìm kiếm, 34 dưới 500ms và 9 vượt. Đây là lịch sử lần đo, không kết luận cuối nếu có lượt sửa và đo lại bên dưới. Mỗi loại báo cáo có số đo riêng khi response hợp lệ; không áp mốc 500ms cho tạo report.

| Ca | Số dòng kết quả | p95 trước | p50 sau | p95 sau | Max sau | Kết luận |
|---|---:|---:|---:|---:|---:|---|
| invoice first | 40000 | 422.67 | 215.41 | 282.54 | 381.05 | Đạt mẫu |
| invoice deep | 40000 | 2742.38 | 193.71 | 263.65 | 341.71 | Đạt mẫu |
| invoice accented | 4 | 12456.92 | 110.06 | 173.77 | 196.28 | Đạt mẫu |
| invoice folded | 4 | 12513.64 | 125.42 | 267.23 | 270.77 | Đạt mẫu |
| invoice broad product | 20000 | — | 414.62 | 706.21 | 717.2 | Chưa đạt mẫu |
| invoice literal wildcard | 0 | — | 387.24 | 643.54 | 681.16 | Chưa đạt mẫu |
| invoice staff own | 10000 | — | 139.28 | 217.37 | 235.1 | Đạt mẫu |
| invoice staff product | 0 | — | 34.64 | 66.97 | 88.38 | Đạt mẫu |
| invoice paid method | 28000 | — | 479.01 | 1208.59 | 1289.32 | Chưa đạt mẫu |
| invoice returned | 2000 | — | 178.78 | 279.14 | 497.3 | Đạt mẫu |
| invoice customer | 8 | — | 609.13 | 914.11 | 1653.8 | Chưa đạt mẫu |
| invoice date and status | 822 | — | 109.76 | 223.35 | 347.89 | Đạt mẫu |
| return selective | 4 | 332.54 | 27.78 | 34.08 | 45.53 | Đạt mẫu |
| return first | 2000 | 297.15 | 91.11 | 173.89 | 176.42 | Đạt mẫu |
| return deep | 2000 | 349.29 | 209.89 | 438.33 | 659.84 | Đạt mẫu |
| return product | 2000 | 575.86 | 1026.31 | 1486.14 | 1528.4 | Chưa đạt mẫu |
| return folded | 0 | 269.43 | 35.76 | 77.64 | 103.34 | Đạt mẫu |
| booking first | 2000 | — | 38.94 | 180.76 | 321.69 | Đạt mẫu |
| booking deep | 2000 | — | 54.41 | 137.15 | 555.07 | Đạt mẫu |
| booking product | 2000 | — | 74.15 | 136.01 | 156.72 | Đạt mẫu |
| booking staff | 2000 | — | 38.86 | 116.08 | 179.26 | Đạt mẫu |
| booking payment filter | 0 | — | 41.49 | 127.93 | 319.6 | Đạt mẫu |
| shipment first | 10000 | — | 55.07 | 82.71 | 91.89 | Đạt mẫu |
| shipment deep | 10000 | — | 72.83 | 142.57 | 171.94 | Đạt mẫu |
| shipment code | 1 | — | 143.18 | 351.23 | 413.77 | Đạt mẫu |
| cash first | 50101 | — | 235.55 | 382.43 | 431.74 | Đạt mẫu |
| cash deep | 50101 | — | 521.28 | 749.77 | 756.44 | Chưa đạt mẫu |
| cash receipt/category | 3123 | — | 170.2 | 215.43 | 222.41 | Đạt mẫu |
| cash note filter | 20000 | — | 362.22 | 528.58 | 565.06 | Chưa đạt mẫu |
| customer first | 5000 | — | 70.95 | 141.14 | 142.94 | Đạt mẫu |
| customer deep | 5000 | — | 6181.26 | 10535.99 | 12891.29 | Chưa đạt mẫu |
| customer text | 1 | — | 103.63 | 154.02 | 203.09 | Đạt mẫu |
| customer debt range | 250 | — | 4467.89 | 10636.82 | 11037.82 | Chưa đạt mẫu |
| customer staff | 5000 | — | 36.87 | 105.05 | 151.12 | Đạt mẫu |
| customer invoice filter | 1 | — | 148.26 | 408.89 | 718.46 | Đạt mẫu |
| receipt first | 100 | — | 38.92 | 57.1 | 70.23 | Đạt mẫu |
| receipt product | 1 | — | 200.98 | 327.45 | 453.74 | Đạt mẫu |
| stock ledger | — | — | 61.17 | 131.14 | 138.23 | Đạt mẫu |
| products first | 10000 | — | 91.41 | 122.22 | 123.81 | Đạt mẫu |
| products deep | 10000 | — | 115.15 | 177.99 | 187.29 | Đạt mẫu |
| products folded | 1 | — | 46.75 | 62.11 | 67.43 | Đạt mẫu |
| products staff folded | 1 | — | 33.91 | 58.03 | 62.26 | Đạt mẫu |
| POS folded | 1 | — | 67.89 | 127.61 | 143.67 | Đạt mẫu |
| report DAILY_SALES | 3452 | — | 1001.46 | 2027.37 | 2350.1 | Đã đo |
| report DAILY_CASH | 4109 | — | 86.15 | 110.39 | 138.7 | Đã đo |
| report SALES_RETURNS | 164 | — | 1547.49 | 3710.01 | 3887.2 | Đã đo |
| report GOODS_SALES | 3288 | — | 186.56 | 236.89 | 246.6 | Đã đo |

Bốn trường hợp chưa có đủ 30 lượt trong lần này: Tổng quan giao hàng có `asOf` thay đổi từng lượt (harness cũ so SHA cứng; đã sửa chỉ loại đúng timestamp này); DAILY_GOODS 31 ngày trả 422 >1.000 SKU đúng contract, dùng 7 ngày hợp lệ để đo; SALES_TIME và SALES_GROSS_PROFIT 31 ngày trả 500, phải ghi nhận lỗi và chẩn đoán SQLSTATE trước khi sửa, không nới timeout.

### Lựa chọn tối ưu đã đo

- Invoice folded search dùng đúng `lower(translate(normalize(...,NFD),'Đđ…','Dd'))`, escape literal %, _, backslash; index 110 trên line snapshot của POS/giao; giữ source/role và tính tiền cho cả bộ lọc. Natural EXPLAIN selective dùng cả hai GIN index. Invoice deep tổng hợp trước sửa có JIT compile 666ms trên 40k; `SET LOCAL jit=off` chỉ giao dịch danh sách, p95 sau 263.65ms và exact SHA. Broad return source query đẩy row-valued (return_id, invoice_id) semijoin vào mỗi nhánh, giữ kiểm chứng liên kết; natural EXPLAIN count từ 225ms xuống 131ms trong đo smoke nhưng 30 lượt rộng dưới tải vẫn 1.486s, chưa đạt. Không đổi migration lịch sử.
- Bản thử cache báo cáo: DAILY_SALES 31 ngày 3.452 dòng, JSON 917.084 bytes/bản, heap tăng khoảng 2.40–2.56MB qua GC forced ở 4 bản, người thứ 5 trước sửa bị từ chối. Giữ tối đa 4 snapshot, 8MiB/bản, bỏ bản cũ nhất không pin xuất file; chủ sở hữu, quyền và TTL vẫn kiểm. Sau sửa 5/5 lần tạo được (heap từng lượt khoảng 2.47/2.52/2.54/2.54/1.79MB; lượt 5 bỏ bản cũ); test pin xuất, stale-ID, owner/TTL.

### Đổi tài khoản ngân hàng — migration 111

**Một** HTTP POST lưu mặc định trước sửa 56.862,76ms, sau sửa 462,40ms (cùng fixture); không trình bày là p95. Queue 2.000 hóa đơn còn phải thu, stale 2.000 → 0, worker xử lý 2.000 nguồn trong 46.825ms, pending=false. API từ chối PDF cũ khi pending, nguồn bản in effective PENDING; snapshot cũ không đổi, mẫu hóa đơn đã thu đủ giữ nguyên phiên bản và byte hash snapshot, tài khoản mới đúng. Mẫu PDF render thực xem kiểm thử bank riêng; không giả đã render tất cả 4.000 format mới.

### Tải chồng trên bản sao fixture

- HTTP báo cáo cả năm 422 INVALID_INPUT (contract 31 ngày). Hai reader SALES_TIME và SALES_GROSS_PROFIT một năm chạy nội bộ đều timeout SQLSTATE 57014; export 200, 5.514.113 bytes, 7.210ms; POS 30/30 HTTP200, trùng ít nhất một tải 30/30, cả ba 16/30, p95 **1.411,37ms** (chưa đạt 1s).
- Hai report HTTP 31 ngày dưới tải trả 500 (15.924ms/16.856ms wall), export200 cùng kích thước 2.482ms; POS 30/30 HTTP200, trùng tải 30/30, cả ba 7/30, p95 670,81ms. **Cả kịch bản chưa đạt vì report lỗi**, không suy ra đạt chỉ từ POS. Parser dòng CSV lần đầu sai escape, không dùng số “1 dòng”; cần xác minh export 50k thực bằng parser sửa. DSN bình thường, limiter 5s riêng subprocess bank ban đầu không áp dụng vào báo cáo. Reader production tự đặt statement_timeout 8s.

## Kết quả sau các tối ưu bổ sung (quiet window, không dừng dev)

Mỗi dòng dưới là 30 lượt, cùng bộ dữ liệu. Các ca có baseline lần chạy rộng đều khớp SHA và số dòng. 3 ca mới không có SHA trước: Staff có kết quả, creator+product, tổng quan giao. Hai ca danh sách vẫn vượt 500ms; không đánh dấu TEST-08 đạt toàn bộ.

| Ca | p95 lần rộng | p95 cuối (ms) |
|---|---:|---:|
| Invoice accent | 173.77 | 38.42 |
| Invoice folded | 267.23 | 37.11 |
| Invoice broad product | 706.21 | **580.92** |
| Invoice literal wildcard | 643.54 | 165.78 |
| Invoice Staff không khớp | 88.38 | 18.78 |
| Invoice Staff khớp | — | 19.90 |
| Invoice nhiều creator + product | — | 37.97 |
| Invoice payment | 1208.59 | 294.77 |
| Invoice customer | 914.11 | 429.67 |
| Return broad product | 1486.14 | 286.69 |
| Delivery overview | — | 14.87 |
| Cash deep | 749.77 | **544.95** |
| Cash note | 528.58 | 253.80 |
| Customer deep | 10535.99 | 58.58 |
| Customer debt range | 10636.82 | 453.67 |

Invoice: probe giới hạn 1.001 ID/nguồn, dùng danh sách nhỏ để giới hạn aggregate theo nguồn; broad fallback, không áp giới hạn kết quả hoặc tổng tài chính. Customer deep chọn ID trang trước khi chiếu nợ khi lọc/sort không phụ thuộc nợ; customer debt range rộng dùng cùng event builder và 4 điều kiện kiểm chứng ledger dạng set-based; kết quả scalar và grouped của **5.000/5.000 khách khớp, 0 sai**, 3.146,85ms cho phép đối chiếu toàn bộ. Giá trị null/âm/0 và phạm vi Staff được giữ. Regression 7 suite, 32/32 PASS. Các kết quả cũ chưa được đo lại trên commit cuối không phải bằng chứng full-run trên head cuối.

### Báo cáo sau migration 112

EXPLAIN trước sửa (diagnostic 30s, không phải API) cho SALES_TIME lặp Seq Scan cashbook 3.452 lần, 13.639ms riêng node; API thật vẫn giới hạn 8s và trả 500. Index partial FK phiếu trả giao, lọc nhánh nguồn tại lateral và JIT tắt cục bộ, không đổi công thức. Diagnostic toàn bộ 3.452 dòng SHA khớp tuyệt đối trước/sau cho cả SALES_TIME (14.564,79 → 319,70ms) và GROSS_PROFIT (17.310,45 → 383,57ms). API thật sau sửa, 30 lượt:

| Báo cáo | Khoảng | Số dòng | p95 ms |
|---|---|---:|---:|
| SALES_TIME | 31 ngày | 3452 | 380.45 |
| SALES_GROSS_PROFIT | 31 ngày | 3452 | 394.96 |
| SALES_RETURNS | 31 ngày | 164 | 168.45 |
| DAILY_GOODS | 7 ngày | 805 | 62.91 |

DAILY_GOODS 31 ngày vượt cap 1.000 SKU vẫn 422 theo contract, không nới hạn mức. SALES_RETURNS khớp digest trước đó; 2 báo cáo timeout trước không có digest API baseline, chỉ đối chiếu raw reader nêu trên. 5 suite regression report/migration, 11/11 PASS (index partial down/up không đổi dòng ledger).

### Tải đồng thời sau sửa báo cáo

- Annual: API 422 đúng giới hạn 31 ngày; reader cả năm vẫn timeout. Export HTTP200 **50.000 dòng dữ liệu** (5.822.144 bytes, 2.317,59ms); 30/30 POS HTTP200, p95 197,03ms (30 trùng ít nhất một tải, 7 trùng cả ba). Không tính đạt scenario cả năm.
- 31 ngày hợp lệ: trong lần đo ban đầu sau 112, cả hai report HTTP201 (3.452 dòng) và export HTTP200 50.000 dòng; chỉ 4 checkout bắt đầu khi cả ba tải active, nên không dùng mẫu đó kết luận p95.
- Wave đo lại trên bản sao DB mới, warm-up POS HTTP200 205,75ms, **6 wave x hai report + CSV**, cả 12 report HTTP201, mỗi bản 3.452 dòng; 6 CSV HTTP200, mỗi file 50.000 dòng. **30/30** POS HTTP200 và **30/30** bắt đầu khi cả ba request đang active, p95 **2.144,56ms**, max 2.660,02ms. Report theo wave: SALES_TIME 423–746ms, GROSS_PROFIT 474–3.145ms, export 2.301–3.206ms. **Chưa đạt mốc POS dưới 1s**; không kết luận TEST-08 hoàn tất. Checkout nối tiếp, mỗi lượt đợi lượt trước xong, không chạy song song nhiều quầy. Đây là thực nghiệm local qua HTTP inject và PostgreSQL, không có đo mạng/TLS production.
- **Sau sửa review:** xuất sổ quỹ đọc theo lô và nhường lượt khi ghi file. Đo lại hai lượt cùng kịch bản, mỗi lượt trên bản sao DB mới: 30/30 POS HTTP200, p95 **314,15ms** và **408,40ms**, max 455,20ms. Mốc POS dưới 1s đạt trên máy local; các giới hạn đo nêu trên vẫn giữ.
