# Sao lưu hằng ngày và phục hồi Store (164.2e)

## Phạm vi

Công cụ logic dùng `pg_dump` / `pg_restore` cùng phiên bản lớn PostgreSQL, Node 24 và dependency đã khóa trong repo (`pnpm install --frozen-lockfile`). Bao gồm **hai database PostgreSQL riêng**: Store và Keycloak; toàn bộ object hiện tại trong bucket private của Store, kể cả ảnh/PDF. Không thay thế WAL/PITR của chặng 147; giữ cấu hình, image đúng commit, chính sách IAM, role PostgreSQL, CA, cấu hình Keycloak và khóa/secret trong kho bí mật riêng; các role toàn cluster và dữ liệu không nằm trong bucket chỉ định không thuộc bản dump. Keycloak dùng chế độ PostgreSQL như cấu hình staging, không phải H2 của trial.

Chặng 161 mới chạy trên server được phê duyệt. Không dùng `infra/compose.yaml` hay database thử của người dùng để diễn tập.

## Chuẩn bị (Admin hạ tầng)

1. Tạo một thư mục dành riêng cho archive ngoài Git, ví dụ `/srv/mya-backup`, quyền 0700. Tạo khóa ngẫu nhiên 32 byte **ở chỗ khác**, không nằm trong thư mục archive, quyền 0600. Đặt bản sao khóa trong secret manager độc lập với nơi giữ backup; mất khóa thì không thể phục hồi. Windows: giới hạn ACL cho đúng tài khoản thực thi. Không gửi khóa, file cấu hình hay archive lên Git, chat/log.
2. Tạo cấu hình JSON riêng ngoài checkout và archive, quyền 0600; mẫu `infra/backup/backup.config.example.json`. Dùng tài khoản backup DB có quyền đọc tất cả schema cần thiết và metadata; quyền tạo database chỉ dành cho tài khoản phục hồi, không cấp cho runtime. Dùng tài khoản kho tệp dành riêng cho backup có quyền List/Get đúng bucket. Khi phục hồi dùng account có quyền Head/CreateBucket, Put/Get/List trên **đích mới**, không phải credential runtime. Dùng TLS server hợp lệ cho kết nối qua mạng; lưu CA tin cậy theo hệ điều hành, PostgreSQL client và Node. `pgBin` có thể để trống nếu binary đã ở PATH.
3. Tạo khóa một lần, ví dụ trên máy có Node:
   ~~~sh
   node -e "require('node:fs').writeFileSync('/secure/mya-backup-key.bin',require('node:crypto').randomBytes(32),{flag:'wx',mode:0o600})"
   ~~~
   Không dùng lại khóa thử trên môi trường thật. Thay khóa có chủ đích, giữ khóa cũ ở kho bí mật đến hết thời gian lưu bản cũ. Archive từ khóa cũ không bị tự xóa.
4. Chặn lập chứng từ/nhận đơn mới, dừng API và worker sau khi chờ job đang làm xong, dừng Keycloak, chặn luồng tích hợp và bất kỳ tiến trình ghi DB/object khác. Để dịch vụ PostgreSQL và kho tệp chạy. Xác minh không còn writer. `--quiesced` là cam kết của vận hành, không phải lệnh tự dừng stack; backup kiểm dữ liệu trước/sau để phát hiện thay đổi nhưng không đảm bảo nhất quán nếu vẫn có writer.

## Backup

~~~sh
node scripts/store-backup.mjs backup /secure/source.json --quiesced
~~~

Đo từ lúc dịch vụ ngừng ghi đến khi archive được hoàn tất. Công cụ backup tuần tự 2 database và object, mã hóa mỗi phần bằng AES-256-GCM với nonce ngẫu nhiên, dữ liệu xác thực ràng buộc tên archive + tên phần, manifest mã hóa chứa hash SHA-256 của từng phần, số dòng/đối chiếu nguồn, danh mục object và metadata. Không ghi dump rõ ra đĩa. Chỉ sau khi xác thực các file, đối chiếu lại dữ liệu nguồn và đổi tên thư mục `.partial` nguyên tử thì mới có archive hoàn chỉnh. Kết quả thành công chỉ in mã archive và số object, không in số tiền/token hay đường dẫn object.

Lưu `retentionDays` (1–3650) bản theo ngày cấu hình. Sau khi tạo archive mới, chỉ xóa archive đúng định dạng, chứa manifest xác thực bằng khóa hiện tại và toàn bộ tập file đúng dự kiến; không đụng file khác, thư mục .partial, archive thuộc khóa khác. Bản lỗi không được tính là thành công; trạng thái khác 0 báo giai đoạn lỗi. Đặt lịch hằng ngày trong công cụ lập lịch server **ở chặng 161**, giám sát mã thoát, đo thời gian, cảnh báo nếu không có backup mới quá 24 giờ; chỉ mở lại writer sau khi xác định tình trạng backup và bảo đảm an toàn. Dọn `.partial` chỉ sau khi xác minh không còn process viết và có bản backup tốt.

## Restore vào đích mới (không tự cutover)

1. Giữ nguyên database, bucket và dịch vụ đang hoạt động. Chọn host/cluster phục hồi riêng, hai tên DB **chưa từng tồn tại** có dạng `mya_restore_<mã_lần_phục_hồi>`, bucket mới `mya-restore-<mã-lần-phục-hồi>`. Với diễn tập, hai tên DB phải kết thúc `_test`; port chỉ loopback. Không trỏ API/Keycloak/worker hiện tại vào đích trước khi đối chiếu đã đạt.
2. Cấu hình JSON đích riêng bên ngoài repo/backup; `storeUrl`, `identityUrl` và `storage.bucket` đều khác tên nguồn; `backupRoot` và `keyFile` trỏ thư mục archive và khóa phục hồi. Host/port có thể khác; tài khoản database đích phải có CREATEDB và được dùng làm owner. Không chạy với mật khẩu runtime. Cấp lại quyền runtime đúng runbook ở đích sau restore, không copy role/ACL từ hệ thống nguồn.
3. Thực hiện, chỉ dùng ID archive hoàn chỉnh, không nhập đường dẫn archive tùy ý:
   ~~~sh
   node scripts/store-backup.mjs restore /secure/target.json mya-backup-YYYYMMDDTHHMMSSZ-XXXXXXXXXXXXXXXX
   ~~~
   Nếu phát hiện sai khóa, hash/tag không đúng, DB hoặc bucket đã tồn tại, lệnh thoát khác 0. Xác thực trước khi tạo đích. `CREATE DATABASE` không xóa/ghi đè; `pg_restore` không dùng clean, chạy trong một transaction; object dùng precondition không ghi đè. Không tự dọn đích lỗi: giữ cách ly để điều tra, chọn tên mới khi chạy lại; không trỏ traffic sang đó. Tuyệt đối không drop database/bucket đang chạy.
4. So sánh tất cả số dòng schema public, SKU, tổng số lượng/giá trị tồn, tổng quỹ, công nợ phải thu POS, nợ NCC theo ledger, nguồn mở đầu/điều chỉnh nợ khách, COD gộp/thu COD và fingerprint toàn bộ dòng nguồn giao dịch (phiếu đặt, bán/đổi trả, kho, công nợ, sổ quỹ, giao). Đối chiếu đúng mọi tên/kích thước/SHA-256 object và schema Identity. Lệnh in `restore-verified` khi khớp; **chưa chuyển traffic**. Lệnh là đối chiếu bảo toàn nguồn, không chứng minh dữ liệu kinh doanh nguồn vốn đúng.
5. Dùng phiên bản image đúng lúc backup, cấu hình role/IAM riêng; đọc thử bằng API đã đăng nhập với tài khoản mẫu phù hợp, đối chiếu sổ quỹ và nợ theo nghiệp vụ, xem tồn, xem/in PDF/ảnh và đăng nhập Keycloak. Kiểm lại source chưa đổi và chỉ khi chủ dự án duyệt thì mới cân nhắc cutover. Mốc diễn tập RTO < 30 phút tính từ bắt đầu restore, gồm tạo đích + dữ liệu + đối chiếu + startup/đăng nhập kiểm tra. RPO phụ thuộc lần backup và WAL/PITR được triển khai thật ở chặng 161.

## Diễn tập cục bộ

Từ root repo, PostgreSQL client ở PATH, chỉ dùng image đã ghim:

~~~sh
pnpm --filter @mya/server exec node --import tsx ../../tests/fixtures/run-stage-164-backup.mjs
~~~

Fixture dựng PostgreSQL, Keycloak dùng PostgreSQL và RustFS Docker mới theo nhãn `mya.fixture=stage164backup`, volume tạm chưa bao giờ dùng thật và port ngẫu nhiên loopback. Tạo nghiệp vụ bằng seeder dùng thử đã có, ảnh qua module upload thật. Khóa/password ngẫu nhiên từng lần. Kiểm backup và restore, khóa sai/file sửa bị chặn trước khi tạo đích, tạo lại trùng tên và trùng bucket bị từ chối, DB/object nguồn không bị ghi đè, đọc lại ảnh và đăng nhập Keycloak phục hồi. Cấu hình/khóa/archive tạm riêng được dọn sau khi chạy.

## Bằng chứng local 24/12/2026

- `node --check scripts/store-backup.mjs`, `node --check tests/fixtures/run-stage-164-backup.mjs`: đạt. Unit `stage-164-backup-crypto.test.mjs`: 2/2 đạt (xác thực AES-GCM, sai khóa, sửa dữ liệu/tên phần/ID, object rỗng; retention chỉ xóa archive hết hạn được xác thực, giữ archive khác khóa, file dư và `.partial`).
- Diễn tập bằng lệnh ở trên kết thúc exit 0: PostgreSQL thật, Keycloak chạy thật và RustFS thật trên fixture mới, dữ liệu dùng thử với 3 SKU; 123 bảng Store và 101 bảng Keycloak; số dòng và fingerprint mọi bảng, số SKU/tồn/các nguồn công nợ/quỹ khớp, 1 ảnh byte-for-byte. Khôi phục Keycloak đăng nhập quản trị thành công và ID hai tài khoản mẫu khớp. Đọc ảnh qua module Store thật, nguồn nguyên vẹn. Từ chối sửa ciphertext, sai khóa, chạy lại đích đã có, bucket đích đã tồn tại.
- Backup 3,70 giây; restore và đối chiếu 8,52 giây; từ bắt đầu restore qua kiểm tra từ chối trùng đích, đọc ảnh, khởi động Keycloak và đăng nhập 56,29 giây; cả buổi diễn tập từ bắt đầu backup (kể cả các ca từ chối) 61,59 giây. Đạt dưới 30 phút với fixture mẫu trên máy local đang có tải reseed benchmark, không suy ra RTO server hay dữ liệu thật. Chưa triển khai lịch server/WAL, SLA lưu trữ, bộ dữ liệu nhập thật hoặc thử trên staging; chặng 161 kiểm lại với hạ tầng và dữ liệu được duyệt.
