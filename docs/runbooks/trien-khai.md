# Triển khai, kiểm tra và quay lui Mya Store / Origin (OPS-06)

Tài liệu kỹ thuật **dự thảo để diễn tập bằng dữ liệu mẫu**, không phải quyết định Go. Chặng 161 cần VPS, tên miền, quyền và dữ liệu đã được duyệt; chặng 162 cần quyết định Go của chủ shop. Chặng 164 không được triển khai thật. Không đưa thông tin xác thực, tệp xuất hay chứng từ thật vào Git hoặc log. Đọc ADR 0006, 0016, 0021; giữ những mục đã hoãn. Chỉ dùng bản build có SHA bất biến và đúng hợp đồng OpenAPI.

## Vai trò và điểm dừng

| Bước | Ai | Lệnh / việc làm | Kiểm chứng và thời gian dự kiến |
|---|---|---|---|
| 0. Chốt cửa sổ | Chủ dự án + vận hành | Ghi SHA Store/Origin, tag/digest API, worker, web của cả bản hiện tại và bản mới; TEST-07 pin Origin, CI cả hai repo; duyệt PM-19/DATA-02/03 và ánh xạ | 15–30 phút chuẩn bị; CI đỏ, mapping thiếu, hoặc chưa có Go thì không cutover |
| 1. Hạ tầng riêng | Vận hành + DBA | Chỉ trên host đã cấp: tạo file env ngoài Git từ `infra/staging/staging.env.example`; cấu hình hai hostname, TLS, realm, DB, bucket và secret manager. `dc config --quiet` | Xác nhận service riêng và không có cổng trực tiếp API/Keycloak/DB. DNS/TLS thật chỉ 161 |
| 2. Ảnh ứng dụng | Vận hành | `docker build --target api -f infra/docker/server.Dockerfile -t <SHA-api> .`; tương tự target worker; `docker build -f infra/docker/web.Dockerfile -t <SHA-web> .`. Đặt STAGE_API_IMAGE, STAGE_WORKER_IMAGE, STAGE_WEB_IMAGE cùng SHA đã kiểm | Xác nhận digest và Chromium PDF smoke, không trôi latest; ~10–20 phút tùy cache, làm trước cửa sổ |
| 3. Sao lưu | Vận hành + DBA | Ngừng nhận đơn và thao tác ghi; dừng API/worker, Keycloak, poll/scheduler/Horizon Origin, tất cả writer; giữ DB/storage chạy. Chốt UTC, số SKU, tồn, giá trị tồn, nợ, quỹ, số tệp, watermark. Chạy backup bên dưới | Backup có mã hóa, khóa riêng; restore vào đích mới và khớp 0; RTO mục tiêu <30 phút, ghi RPO quan sát |
| 4. Schema | DBA | `dc up -d postgres identity-db keycloak storage`; DB owner tạo runtime role riêng, không DDL; `dc --profile migration run --rm migrate`. Cấp lại quyền runtime đúng bảng cột; kho đối tượng private theo README. Origin migrate bằng owner riêng theo phiên bản đã pin | Đối chiếu mốc schema, số SKU, quyền và thời gian lock; 5–15 phút ước tính, đo rehearsal. Không chạy migration cũ từ bản cũ |
| 5. Khởi động tắt nghiệp vụ | Vận hành | `STAGE_ENABLED_MODULES=` trong env. `dc up -d api worker web proxy`; kiểm `dc ps`, /health/live, /health/ready, đăng nhập Admin/Staff, cookie, TLS, CSP, ảnh/PDF/tải. | 2–5 phút; module tắt 404, không dùng fixture gate hay `TRIAL_MODE` |
| 6. Bật theo module | Chủ dự án cho phép, vận hành làm | Sửa env lần lượt `goods` → `goods,stocktake` → `goods,stocktake,sales` → `goods,stocktake,sales,reports`. Sau mỗi lần: `dc up -d --force-recreate api worker` | Kiểm quyền và smoke từng bước, ~5 phút/module. Nhập/kiểm/bán/trả thử trên staging mẫu, đối soát chứng từ; Admin và Staff đúng phạm vi |
| 7. Tích hợp Origin | Chủ dự án + DBA + vận hành | Chỉ sau 159/161: kiểm mapping UUID và mọi giá/phí giao thức, tạo client credentials riêng; thêm `origin` vào STAGE_ENABLED_MODULES. Cờ API/worker Store phải bật riêng bằng overlay. Khóa SQL Origin và bật công tắc như dưới. | TEST-07 bảy pha, browser, không đơn trùng; 10.000 SKU <30s, delta/heartbeat ≤60s. Chưa có số dữ liệu thật thì vẫn tắt |
| 8. Go/no-go | Chủ shop | UAT, máy in thật, đối chiếu mở đầu và snapshot, duyệt Go rồi mới nhận đơn thật. | Không tự nghiệm thu. Theo dõi quỹ/kho/đơn và các ngưỡng dưới trong ca đầu |

Tất cả lệnh dùng cùng file env đã xác minh. Ví dụ POSIX shell **chỉ trên máy được cấp phép**, từ checkout Store:

```sh
f='/secure/store-staging.env'
dc() { docker compose --project-name mya-store-staging --env-file "$f" -f infra/staging/compose.yaml "$@"; }
dc config --quiet
```

PowerShell dùng mảng `$dc=@('compose','--project-name','mya-store-staging','--env-file',$f,'-f','infra/staging/compose.yaml')` rồi `docker @dc <lệnh>`. Không in `docker compose config` đã interpolate secret, không `down -v` trên stack vận hành. Thực hiện provisioning đúng [staging reference](../../infra/staging/README.md) và [trial mẫu](../../infra/trial/README.md) (hai stack khác nhau). Khi chạy thử local dùng tên project mới và dữ liệu mẫu; không dùng env dev đang chạy, không trỏ vào host thật.

## Sao lưu và khôi phục

Tài liệu/lệnh chính: [backup-restore.md](backup-restore.md), config mẫu `infra/backup/backup.config.example.json`. Backup PostgreSQL Store + PostgreSQL Keycloak + object bucket (không áp dụng H2 nội bộ Keycloak trial); nguồn phải dừng mọi ghi. Khóa 32 byte ở nơi ngoài Git và khác kho backup. Config riêng quyền đọc/ghi tối thiểu cho từng môi trường. Lệnh:

```sh
node scripts/store-backup.mjs backup /secure/source.json --quiesced
node scripts/store-backup.mjs restore /secure/target.json <backup-id>
```

Restore **chỉ** tạo database/bucket mới, không dùng lại tên đã có. Kiểm số SKU, tồn, công nợ, quỹ, tệp và dấu vân dữ liệu; kiểm ảnh/PDF SHA-256, login Admin/Staff, quyền tải. Ghi RTO từ lúc sự cố mô phỏng tới khi kiểm health/đối soát hoàn tất, RPO từ điểm sao lưu; phục hồi role/secret/CA riêng. Không đồng nhất logical backup với PITR hoặc backup offsite; cần xác minh tại 161.

## Bật tích hợp và khóa database Origin

1. Tạm dừng nhận đơn web; kiểm lịch sử/chứng từ và mapping do chủ dự án duyệt. Store giữ danh mục và giá/tồn, Origin giữ nội dung web. Không dò mapping theo tên/SKU. Tạo Keycloak service client cho đúng môi trường, 15–30 giây poll, xác nhận cấu hình phí giao (0 khi miễn phí) và prepaid=0.
2. Trên Store, đặt module `origin` cùng các module được phép; API/worker dùng **overlay opt-in** `-f infra/staging/origin-enabled.compose.yaml` (cùng project/env), chứa `ORIGIN_INTEGRATION_ENABLED=1`. Không bật chỉ bằng module hoặc NODE_ENV. Tạo cấu hình kho active và client identity theo API Admin sau khi có mapping/chứng từ đầu kỳ; đối soát 0. Không cấu hình cờ bằng URL do khách cung cấp.
3. Origin: khi ứng dụng viết legacy đã dừng, chạy CLI từ checkout/backend bằng quyền database owner đã provision (không là runtime role). Đưa DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD, DB_APP_USERNAME và DB_APP_PASSWORD từ kho secret vào môi trường lệnh, **không ghi giá trị ra màn hình**. Dùng `php tools/provision-db-role.php --lock-store`; chạy lại không tham số không được mở khóa. Runtime phải dùng app role riêng. DB phải từ chối UPDATE kho/đơn bằng app role, cho phép các cột nội dung web. Chỉ tạo mapping/catalog do owner có trách nhiệm trước khi khóa, không nới DML runtime.
4. Đặt `STORE_INTEGRATION_ENABLED=true` và Store base/token URL, client ID/secret, phí giao tương ứng trong env Origin. Tái tạo PHP/Horizon/scheduler theo đúng compose đã cấp. Chạy poll/check health, thử checkout/cancel/outage/replay và đối soát; web phải từ chối đơn khi thiếu dữ liệu hoặc Store không phản hồi. Không quay tự động sang kho legacy hoặc nhận đơn cũ khi chưa xác minh.
5. Quan sát outbox/cursor, heartbeat, đối soát lúc 02:00 Việt Nam. Chênh lệch được báo, không tự ghi sửa.

## Ngưỡng dừng / quay lui

Các con số là điều kiện kỹ thuật dự thảo cho diễn tập; chủ dự án chốt SLA/RPO khi 161–162. Dừng ghi mới ngay và liên hệ chủ dự án nếu bất kỳ:
- **1** đơn trùng, đơn web accepted không có Store booking, tồn/nợ/quỹ lệch **khác 0** (trừ ngoại lệ đã được duyệt), **1** sai quyền/lộ dữ liệu, hoặc QR tài khoản cũ sau thay mặc định.
- 3 lần readiness thất bại cách nhau 10 giây; ≥1 lỗi tài chính/stock integrity; lỗi 5xx >1% trong 5 phút với ít nhất 100 request. Không tự retry lệnh ghi với key khác.
- p95 danh sách/tìm ≥500ms, POS dưới tải hoặc đổi tài khoản mặc định ≥1 giây qua 30 mẫu; heartbeat projection >60 giây; sync 10.000 SKU ≥30 giây; cảnh báo drift bất kỳ. Ngừng bước tiếp theo, điều tra trước khi chuyển thật.
- Restore vượt 30 phút hoặc kết quả đối chiếu không khớp. Không coi backup tồn tại là đã phục hồi.

Quay lui từng bước, giữ bằng chứng:
1. Ngừng ghi/tạo đơn; tắt module/overlay Origin và Origin nhận đơn web một cách fail-closed. Đừng mở legacy writes chỉ để web nhận đơn. API/worker không gọi tích hợp mới; đối chiếu các intent chưa biết kết quả bằng cùng idempotency key. Người điều phối ghi UTC, phiên bản, số chứng từ, tồn/nợ/quỹ, watermark và để riêng log đã che.
2. Nếu chỉ lỗi app, giữ nguyên dữ liệu/schema, quay lại bộ API/worker/web cùng tag/digest đã ghi, giữ migration job ở version biết migration mới; `dc up -d --force-recreate api worker web`. Kiểm health + permission + read/smoke bằng dữ liệu mẫu. Không chạy binary cũ nếu không tương thích schema.
3. **Không rollback bằng down tự động.** Migration 023 có liên kết hóa đơn, 026/029 có giao dịch, 037–048/060–063 có dữ liệu/quyền đã dùng, 098/099/102 có lịch sử tích hợp, 105/106/107/108 có snapshot/metadata/line-note/quyền đang dùng: down có thể từ chối hoặc mất dữ liệu. Không chỉnh migration cũ, không xóa lịch sử. Đọc `down` và điều kiện trên đúng SHA; nếu có dữ liệu mới, giữ migration, forward-fix hoặc restore sang **đích mới** đã đối soát rồi chỉ chuyển traffic khi có quyết định. Index (065 và index mới) có thể giữ trên bản cũ; tách ảnh/app và DDL; đo khóa trên staging, không drop pg_trgm dùng chung. Riêng migration **111 ngân hàng/QR**: API/worker trước 164 không có guard QR cũ, nên **không** khởi động bản cũ trên trigger async 111. Ngắt tất cả writer, giữ worker mới chạy để drain (DBA kiểm không còn latest A4 nào có QR đích cũ hoặc còn phải thu nhưng chưa khớp đích mới). Chờ không còn batch, dừng worker và API. Với đúng image mới, sau khi xác nhận đúng schema tối đa 112 và DBA đã duyệt trên fixture (112 chỉ là partial index, down không sửa ledger; nếu còn migration mới hơn phải rà từng down, không chạy mù), lệnh down có guard nguyên tử:

   ```sh
   dc stop api worker
   dc --profile migration run --rm --no-deps migrate node --input-type=module -e 'import {makeDb} from "./apps/server/dist/src/platform/db.js";import {migrate} from "./apps/server/dist/src/platform/migrations.js";const db=makeDb(process.env.DATABASE_URL);try{await migrate(db,undefined,"110_invoice_line_search_trgm")}finally{await db.destroy()}'
   ```

   Khi migrate về 110, down 112 gỡ riêng index phiếu trả giao trước; down 111 từ chối nếu còn bản in stale hoặc worker đang khóa, phục hồi trigger đồng bộ 088 chính xác và giữ mọi bản PDF bất biến. Nếu từ chối, giữ API mới/guard hoặc dừng in và ghi, không bật bản cũ. Sau down thành công mới đổi digest về bản trước và kiểm đổi mặc định + QR bằng dữ liệu mẫu trước khi mở ghi. Migration 110 index có thể giữ, không sửa dữ liệu.
4. Chỉ khi chủ dự án quyết định thực sự trở lại legacy, đã đối chiếu/cầu nối toàn bộ giao dịch kể từ cutover và không còn writer Store, DBA mới dùng `php tools/provision-db-role.php --unlock-store` với owner. Tắt Store integration flag ở Origin và xác nhận role theo trạng thái rollback; không bật legacy khi dữ liệu thiếu. Bản rollback phải không mất chứng từ phát sinh.
5. Quay lui DB/storage qua bản backup sang đích mới (ở trên); tắt mọi webhook/poll lúc kiểm, không overwrite stack hiện hành. Ghi RTO/RPO và chênh lệch; giữ cả hai đích cho đến khi quyết định chuyển được duyệt. Không khôi phục snapshot cũ để làm mất giao dịch mới mà chưa có cách đối soát.

## Kiểm tra vận hành còn hiệu lực

- Keycloak: passwordPolicy length(15), realm hiện có không tự áp dụng; callback/logout URI chính xác, không wildcard, theme `mya`, locale Việt, direct grant tắt. Staff mặc định không quyền; xác minh bằng user mẫu; logout thu hồi Store session trước khi đi IdP. Nếu IdP lỗi, đăng nhập mới prompt login; trên máy dùng chung phải hoàn tất logout.
- Login edge: 30 request/60s/peer, 120/60s/process, Retry-After; reverse proxy chỉ tin IP cụ thể, không tin XFF do client gửi. Cần đo edge limiting trên server 161. Worker dọn flow/session hết hạn 500/lô, đợi 5s khi hết; theo dõi `Expired auth cleanup failed` và `LOGIN_RATE_LIMITED`.
- Ảnh tải mới: kiểm cấu trúc/giải mã offline, 2 lượt/process, 2 MiB/8192px/32 triệu pixel; 503 khi bận. Kiểm browser runtime PDF trong API/worker; khi đổi Playwright, đổi tag tương ứng. Tệp tải lại phải kiểm quyền.
- Backup/PITR, TLS, IAM, log/metrics, cảnh báo thực, IP proxy đúng, RTO<30 phút, dữ liệu thật, UAT máy in **chưa được nghiệm thu** bằng thử cục bộ. Chỉ staging cấp phép mới xác nhận OPS-03/04/05 và TEST-09.

## Diễn tập chặng 164

Rehearsal dùng dữ liệu mẫu riêng, ghi lệnh/kết quả tại [stage-164-handoff](../progress/stage-164-handoff.md). Kịch bản local `node tests/fixtures/run-stage164-rollout.mjs` chỉ chấp nhận fixture HTTPS 164 đã tạo, bật lần lượt từng module, thử cờ machine riêng, rollback về tắt và phục hồi cấu hình mẫu; kiểm snapshot nghiệp vụ khớp trước–sau. Chạy sau security và ảnh hướng dẫn, trước cleanup. Script kiểm module 160, trial HTTPS, lock/unlock SQL và backup restore chứng minh từng phần; *không* coi các test riêng lẻ là một diễn tập rollback cả bản ảnh đã hoàn tất. Chưa có staging và UAT khách. Sau 164 chủ dự án review REV-04/PM-20; 159, 161, 162 là điều kiện riêng.
