# TEST-08 — đo hiệu năng chặng 164 (chạy thủ công)

Không chạy trong CI thời gian bắt buộc. Chỉ dùng một PostgreSQL **riêng, trống, local loopback, tên `mya_stage164_*_test`**. Không dùng DB dev/staging/production; không chứa dữ liệu khách hàng thật. Script từ chối tên DB khác, đồng thời SQL kiểm tra bảng rỗng trước khi chèn.

## Chạy

Dựng PostgreSQL 18 riêng bằng Docker (ví dụ cổng 55464 chưa dùng, đặt mật khẩu thử trong biến môi trường, không commit). Vì một lần chèn SQL có nhiều khóa deferred, đặt `max_locks_per_transaction=2048` cho container thử; không chỉnh máy chủ thật. Tạo DB `mya_stage164_perf_test`. Cài dependency đúng lockfile hiện tại (`corepack pnpm install --offline --frozen-lockfile` nếu đã có cache).

Đặt `TEST_DATABASE_URL` trỏ đúng test DB (không ghi giá trị chứa mật khẩu vào log/Git), rồi chạy từ thư mục `apps/server`:

```sh
node --import tsx ../../tests/performance/stage164.mts --seed --group=all --out=after.json
```

`--seed`: chạy migration, SQL `stage164-seed.sql` và `stage164-receipt-proof.sql`; chỉ chạy **một lần** trên DB trống. Nếu cần dùng `psql -v ON_ERROR_STOP=1 -f` riêng, migrate trước, thực hiện hai file theo thứ tự rồi chạy benchmark không `--seed`. Bộ dữ liệu là **dữ liệu lịch sử tạo bằng SQL**, không phải bằng chứng mọi workflow có thể tự tạo đúng 40k chứng từ: 10.000 SKU, 5.000 khách, 30.000 POS + 10.000 giao hàng trong 365 ngày, 2.000 phiếu đặt, 2.000 trả hàng POS, 100 phiếu nhập, 50.101 phiếu thu/chi, 52.000 biến động kho. Kho, tiền, nợ, chứng từ gốc và số lượng khớp được assert. 80.000 định dạng bản in hóa đơn tạo set-based từ nguồn thật của fixture; chỉ tạm tắt các trigger capture in dư thừa khi chèn SQL lịch sử, bật lại trước khi đo; các ràng buộc kho/tiền/quyền vẫn hoạt động. Mẫu bản in được gọi lại bằng hàm capture thật và phải không tạo revision mới. Phiếu nhập có snapshot PENDING, không giả byte PDF.

### Các nhóm đo

```sh
node --import tsx ../../tests/performance/stage164.mts --group=search --out=after-search.json
node --import tsx ../../tests/performance/stage164.mts --group=other --out=after-other.json
node --import tsx ../../tests/performance/stage164.mts --group=reports --out=after-reports.json
node --expose-gc --import tsx ../../tests/performance/stage164.mts --group=report-cap
node --import tsx ../../tests/performance/stage164.mts --group=debt-proof
node --import tsx ../../tests/performance/stage164.mts --group=export50k
```

Mỗi trường hợp mặc định 30 lượt đo (sau 1 lượt warm-up), định lượng p50/p95/max bằng thời gian thực của Nest/Fastify `app.inject` qua đúng controller, quyền session, transaction và PostgreSQL. Không đo qua mock HTTP hoặc bypass bộ lọc. `--samples=2` chỉ smoke/diagnose, **không thay cho p95 30 mẫu**. Có thể chọn `--case=invoice folded|customer deep` (quote theo shell). `--explain` ghi plan/index thực tế; EXPLAIN chạy ngoài transaction nghiệp vụ nên các `SET LOCAL` của giao dịch HTTP không tồn tại ở plan này. Không buộc planner dùng chỉ mục.

Để so trước–sau trên cùng fixture, giữ JSON `--out=before.json` khi đo code gốc; `--compare=before.json` kiểm SHA-256 toàn bộ payload và số dòng với cùng trường hợp, ngoài đúng ID/thời điểm tạo snapshot báo cáo và trường `asOf` của tổng quan giao hàng vốn theo thiết kế thay đổi mỗi request. Ghi NO_BASELINE khi không có số đo trước, không giả là đã đối chiếu. Code gốc có thể lấy tại commit 854a10d; nếu tái hiện baseline ở worktree khác, chép riêng các script benchmark (không chép code sửa), chạy DB fixture sạch cùng ngày/số liệu. Chỉ chạy `--seed` trên DB mới, không phục hồi vào DB đang chạy.

### Bản in ngân hàng

```sh
node --import tsx ../../tests/performance/stage164.mts --group=bank --bank-number=00000003
# Sau migration 111, trên cùng fixture đã có ngân hàng mặc định trước:
node --import tsx ../../tests/performance/stage164.mts --group=bank --bank-number=00000004 --drain-bank
```

Đo **một lần lưu** tài khoản mặc định (khác p95 30 lượt danh sách), kiểm snapshot cũ bị từ chối khi đang cập nhật, queue cho hóa đơn còn phải thu, không sửa bản cũ đã chốt hay hóa đơn đã thu đủ. Các giá trị tài khoản trên là giả thử, không phải số tài khoản thật.

### Tải chồng report / export / POS

Tạo bản sao riêng của fixture DB thử (`mya_stage164_load_test`; chỉ khi không có connection tới fixture gốc, dùng `CREATE DATABASE ... TEMPLATE ...` trong **container thử**). Đặt `TEST_DATABASE_URL` trỏ bản sao và chạy:

```sh
node --import tsx ../../tests/performance/stage164.mts --group=contention
```

Bài thử này ghi 60 hóa đơn mới vào bản sao; không dùng bản sao để đối chiếu SHA hoặc chạy lại trên fixture gốc. Ghi status POS, số mẫu thực sự trùng thời gian, p95, trạng thái/độ dài CSV. Ngày xuất 2025-12-24 đến 2026-12-23: có đúng 50.000 phiếu (không gồm 101 phiếu trước kỳ và POS mới). API báo cáo hiện giới hạn 31 ngày; ghi rõ HTTP 422 khi xin cả năm, vẫn thử tải trên reader nội bộ một năm, và thử hai HTTP báo cáo hợp lệ 31 ngày riêng, không nới contract. Báo cáo Hàng hóa cuối ngày còn cap 1.000 SKU, nên đo phạm vi 7 ngày hợp lệ và ghi trường hợp 31 ngày quá cap. `--group=report-diagnose --diagnostic-explain` có giới hạn 30s **chỉ cho EXPLAIN chẩn đoán** trong DB test; reader thường vẫn 8s như app. Không dùng kết quả chẩn đoán làm kết quả API.

Sau khi xong, dừng/xóa **chỉ container fixture do mình tạo** và volume thử tương ứng. Không dừng dev stack hay động dữ liệu thật.

Để đo đủ 30 checkout bắt đầu khi hai báo cáo hợp lệ và CSV cùng active, dùng bản sao **mới** độc lập (bài thử ghi POS thật vào DB thử):

```sh
node --import tsx ../../tests/performance/stage164.mts --group=supported-load
```

Bài thử warm-up một checkout, lặp các wave report 30 ngày + CSV 50k và assert mã HTTP/số dòng, ghi p95 đúng 30 checkout bắt đầu khi tất cả ba request còn active. Đọc kết luận dưới 1s từ số đo thực, không chỉ từ status HTTP.

### Stage 166 debt and receivable measurements

Run on the same fixture with 30 samples and compare complete response hashes:

    node --import tsx ../../tests/performance/stage164.mts --group=debt-diagnose
    node --import tsx ../../tests/performance/stage164.mts --case="invoice receivable total|customer debt range" --out=after.json --compare=before.json
    node --import tsx ../../tests/performance/stage164.mts --group=debt-proof

The optional --profile-receivable flag is for untimed diagnosis only (query timing and row counts, without parameters). Never treat a profile or EXPLAIN as HTTP p95.

### Chặng 175 — các báo cáo tháng cùng fixture

Dùng đúng DB mẫu Stage164 đã xác minh ở trên, giữ một bản trước khi sửa mã: chạy nhóm reports ở main để lưu before.json, sau đó chạy (từ apps/server):

    node --import tsx ../../tests/performance/stage164.mts --group=stage175 --out=after175.json --compare=before.json

Nhóm stage175 đo 30 lượt HTTP sau warm-up cho các báo cáo cũ, 11 mode chặng 173 và 6 mode chặng 175 trong tháng 06/2026 (Cuối ngày Hàng hóa giữ 7 ngày do giới hạn 1.000 SKU); thêm 3 báo cáo NCC tháng 12/2025 có 100 phiếu nhập, tránh chỉ đo kỳ rỗng. Hash và số dòng phải khớp các mode cũ có baseline; mode mới ghi NO_BASELINE. Tốc độ tham khảo p95 500ms; ghi rõ mode vượt mốc, không nới giới hạn thời gian hoặc thay bằng số đo mock. Chỉ sử dụng fixture tổng hợp, không dùng dữ liệu thật.
