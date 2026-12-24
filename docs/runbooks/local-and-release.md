# Vận hành môi trường local và chuẩn bị phát hành

## Khi local lỗi

- Xem dịch vụ bằng `docker compose -f infra/compose.yaml ps`. Xem log một dịch vụ cụ thể bằng `docker compose -f infra/compose.yaml logs --tail 80 postgres` hoặc thay tên bằng `keycloak` hoặc `storage`.
- Khi API chưa sẵn sàng, kiểm `/health/live` và `/health/ready`, sau đó đối chiếu trạng thái DB và chạy `pnpm db:migrate` nếu schema chưa sẵn sàng.
- Khi đăng nhập báo chưa cấp quyền, kiểm realm, issuer và seed của dev. Mở web qua `http://localhost:5173`, là origin đã đăng ký trong realm.
- Khi phiếu hoàn thành nhưng PDF đang chờ, xem log worker theo job ID và document ID. Kiểm Chromium, quyền bucket và trạng thái job. Worker thử lại lỗi tạm thời và lưu trạng thái thất bại khi hết lần thử.
- Khi Docker Desktop đang dừng, bật ứng dụng và chờ Linux Engine sẵn sàng. Khi pnpm bị Windows từ chối tạo symlink, dùng PowerShell có quyền phù hợp với thư mục repo và giữ store tại `.local/pnpm-store`.

## Phát hành danh mục đơn vị tính

1. Xác nhận backup có thể khôi phục, sau đó áp dụng migration `002_product_base_units`. Đối chiếu số SKU và số dư trước/sau. SKU cũ chưa có đơn vị sẽ xuất hiện trong bộ lọc **Chưa gán đơn vị**.
2. Phát hành API và web cùng lượt. API mới bắt buộc `baseUnitId` khi tạo SKU, nên cần làm mới các phiên web đang mở trước khi thao tác tạo hàng.
3. Kiểm tra với tài khoản thử trên staging. Tạo một đơn vị, tạo một SKU tồn 0 và đối chiếu audit. Chỉ gán đơn vị cho SKU cũ sau khi xác nhận đơn vị đếm thực tế.
4. Nếu cần quay lui ứng dụng, quay cả API và web về cùng bản trước, giữ migration đã áp dụng và dữ liệu đơn vị. Xác minh đọc danh mục và phiếu nhập bằng bản cũ trước khi mở lại thao tác ghi.

## Phát hành danh sách theo Product

1. Sao lưu và áp dụng migrations `003_product_groups` và `004_product_list_column_preferences` trước khi phát hành API và web.
2. Kiểm tra SKU cũ giữ nguyên ID, tồn và liên kết phiếu. SKU chưa gán nhóm hiển thị như hàng đơn. Đối chiếu phân trang trên Danh sách hàng hóa và luồng chọn SKU khi nhập hàng.
3. Khi quay lui ứng dụng, dùng cặp API và web của bản trước, giữ hai migration cộng thêm và dữ liệu đã lưu.

## Phát hành tạo biến thể

1. Sao lưu và áp dụng migration `005_product_variants` trước khi phát hành API và web. Migration bổ sung danh mục, liên kết và các cột cho SKU, giữ nguyên hàng hóa và chứng từ hiện có.
2. Trên staging, quản trị viên tạo hai thuộc tính. Tạo nhóm 2 × 3, bỏ một dòng, kiểm năm SKU có tồn đầu 0. Nhập hàng cho một SKU và xác nhận chỉ SKU đó tăng tồn. Thử trùng mã khi lưu để kiểm tra cả lượt được hoàn tác.
3. Khi quay lui ứng dụng, quay lại cặp API và web trước, giữ schema và dữ liệu của migration `005`. Dùng bản migration hiện hành khi cần chạy lại job migration.

## Chuẩn bị staging và production

- Với cụm mô tả, ghi chú và tìm nâng cao, sao lưu và áp dụng migration `006_product_notes` trước khi phát hành API và web. Đối chiếu SKU cũ có ba trường ghi chú trống, giờ Việt Nam tại biên ngày và quyền sửa. Khi quay lui ứng dụng, giữ các cột và ghi chú đã lưu. Giữ job migration ở bản biết migration `006` vì bản cũ chưa biết migration này.
- Với tính năng đánh sao SKU, sao lưu và áp dụng migration `007_product_favorites` trước khi phát hành API và web. Thử với hai tài khoản trên staging và kiểm bộ lọc sao khi phân trang. Nếu cần quay lui, phát hành lại cặp API và web trước đó, giữ dữ liệu đánh sao và dùng job migration ở bản biết migration `007`.
- Với định mức tồn theo SKU, sao lưu và áp dụng migration `008_product_stock_thresholds` trước khi phát hành API và web. Đối chiếu định mức mặc định của SKU cũ, số tồn, thẻ kho và phiếu nhập đã hoàn thành. Kiểm tra lọc khi tồn bằng từng định mức và sau khi nhập hàng. Khi quay lui, giữ các cột và giá trị định mức đã lưu, dùng job migration ở bản biết migration `008`.
- Với luồng đọc phiếu nhập từ Thẻ kho, phát hành API và web cùng lượt trên schema hiện có. Trên staging, mở phiếu từ SKU đã nhập, đối chiếu dòng đã chốt và trạng thái PDF, thử với vai trò bị giới hạn. Khi quay lui, dùng cặp API và web trước đó.
- Với hàng tổng và các cột hàng hóa bổ sung, phát hành API và web cùng lượt trên schema hiện có. Trên staging, đổi trang và bộ lọc để đối chiếu tổng theo đơn vị, kiểm giá nhóm và thử lưu cột bằng hai tài khoản. Khi quay lui ứng dụng, dùng cặp API và web trước đó và giữ cấu hình cột theo tài khoản.

- Xây ảnh API/worker từ `infra/docker/server.Dockerfile` bằng build target `api` hoặc `worker`, chạy web tĩnh từ `apps/web/dist`, định tuyến `/api` và `/auth` cùng origin qua HTTPS. Ảnh chạy bằng người dùng không phải root.
- Tạo OIDC client, mapping người dùng và vai trò thực, DB được quản lý và bucket riêng tư. Dùng secret manager hoặc workload identity. Đăng ký callback đúng hostname. Cấu hình riêng thông tin ứng dụng và kết nối bên ngoài theo môi trường.
- Chạy migrations bằng job một lần với quyền DDL. Sau khi triển khai, kiểm health, đăng nhập, quyền truy cập và luồng nhập kho mẫu staging. CI và kiểm thử runtime ảnh là hai cổng riêng.
- Trước phát hành dữ liệu thật, cần kiểm chứng backup/PITR, restore, logging/metrics, audit phụ thuộc/ảnh, vòng đời session/job và rollback. Nếu ứng dụng rollback, dùng ảnh cũ còn tương thích schema. Các tác động xuất ra bên ngoài cần đối soát riêng.

### OPS-03 / HH44: điều kiện qua cổng khôi phục trên staging

- Cần đúng staging và một đích khôi phục riêng, dữ liệu mẫu hoặc snapshot đã ẩn danh, quyền đọc điểm khôi phục và kho đối tượng; không khôi phục đè. Tắt tác vụ gửi ra ngoài (Origin, thanh toán, thông báo) trên đích khôi phục.
- Ghi phiên bản ứng dụng, migration, mốc UTC đã chọn và các mốc kiểm trước/sau. Khôi phục DB bằng chính dịch vụ PITR staging và phục hồi bản PDF từ đúng phiên bản trong kho đối tượng. Ghi thời gian gián đoạn và độ lệch mốc dữ liệu thực tế; đối chiếu với RPO/RTO đã được phê duyệt, không tự đặt số đạt.
- Kiểm mốc trước còn và mốc sau không còn; đối chiếu tồn trước/sau và giá vốn, gắn phiếu nhập/kiểm/bán/trả theo nguồn hiện có, kiểm không trùng phiếu thu/chi, tải PDF kiểm SHA-256 và thử Admin/Staff/không đăng nhập. Trước phát hành, kiểm cấu hình lưu phiên bản và thời hạn giữ của bucket, thời gian/khóa migration với dữ liệu đại diện.
- Nếu migration 023 đã có liên kết hóa đơn, không chạy down phá dữ liệu; rollback app chỉ khi bản cũ còn tương thích schema. Cho chạy lại tác vụ tích hợp chỉ sau khi đã đối soát. Fixture local đạt không thay thế bước này.

- Khi nâng phiên bản Playwright, cập nhật tag image worker và điều kiện kiểm tra phiên bản trong Dockerfile cùng với lockfile. Kiểm tra lại PDF trong container trước khi phát hành.

### SEC-01 / chặng 145: đăng nhập, đăng xuất và ảnh tải lên

- Store giới hạn bắt đầu login: 30 yêu cầu/60 giây/peer kết nối, 120/60 giây/toàn API process; trả 429 và Retry-After trước khi tạo flow. Không tin X-Forwarded-For do người gọi tự gửi. Nếu API sau proxy, peer sẽ là proxy; cần giới hạn bổ sung dùng chung tại edge ở staging/production, cấu hình trust proxy đúng mạng, đo lưu lượng trước khi nâng ngưỡng. Bộ đếm app reset khi process restart, không thay thế edge.
- Worker dọn tối đa 500 flow OIDC và 500 session hết hạn mỗi lượt bằng index expiry và skip locked. Khi còn đầy lô, tiếp tục dọn; khi rỗng/ít hơn lô, đợi 5 giây. Không xóa phiên còn hạn, không log token/secret/cookie. Theo dõi log lỗi `Expired auth cleanup failed` và `LOGIN_RATE_LIMITED` (tối đa một cảnh báo mỗi cửa sổ).
- Keycloak: realm mới dùng `passwordPolicy=length(15)`; realm đã tồn tại không tự đổi qua import template. Cần kiểm tra/cấu hình chính sách trên đúng realm staging trước, xử lý đổi mật khẩu cũ theo quyết định chủ shop. Đăng ký Valid Post Logout Redirect URIs đúng `APP_ORIGIN + '/'`, không wildcard hoặc địa chỉ do client nhập. Link tài liệu: [Keycloak Server Administration Guide](https://www.keycloak.org/docs/latest/server_admin/index.html).
- Trang đăng nhập dùng giao diện `mya` trong `infra/keycloak/themes/mya` (kế thừa `keycloak.v2`, chỉ đổi màu, chữ và lời). Realm tạo mới tự bật. Realm đã có thì vào quản trị Keycloak: *Realm settings → Themes → Login theme* chọn `mya`; *Localization* bật, chỉ chọn Vietnamese và đặt làm mặc định. Trên máy, `docker compose -f infra/compose.yaml up -d keycloak` tạo lại container và nạp lại realm mẫu; tài khoản tự thêm vào realm mẫu sẽ mất.
- Store xóa phiên và cookie trước, trả URL logout Keycloak cố định trong header `X-Mya-Logout-Url`. Trình duyệt đi tới IdP; do không lưu ID token, Keycloak có thể hiện xác nhận. Người dùng xác nhận để kết thúc SSO. Nếu IdP không sẵn sàng hoặc hủy xác nhận, Store vẫn đã thu hồi phiên; lần đăng nhập mới có `prompt=login`. Kiểm trên thiết bị dùng chung với đúng realm thử, không dùng tài khoản thật cho test.
- Ảnh tải mới chỉ ghi sau kiểm cấu trúc và giải mã offline Chromium; tối đa 2 lượt/process, giới hạn thời gian và kích thước 2 MiB/8192 px/32 triệu pixel. 503 khi bận hoặc decoder không sẵn sàng; thử lại sau. Không chạy migrate/ghi đè hoặc chuyển đổi ảnh cũ. Kiểm browser runtime trên cả container API và worker trước release.

### DB-06 / chặng 146: chỉ mục tìm kiếm

- Migration 065 tạo hai GIN trên danh mục SKU/nhóm, dùng extension pg_trgm trong database. Trước staging, xác nhận quyền DDL/extension và dung lượng; nếu role migration không được đăng ký extension, DBA preinstall vào đúng database. Không drop extension dùng chung khi rollback.
- Tạo index trong transaction không concurrent: đo lock và thời gian trên snapshot staging đã được phép, lên cửa sổ bảo trì trước production; không chạy trên dữ liệu thật khi chưa duyệt. Code tìm kiếm vẫn chạy không index khi rollback.
- Sau migrate, đối chiếu API tìm SKU, barcode phân biệt hoa/thường, tên NFC/NFD không dấu, nhóm, ghi chú, filter, giá và tồn; đo p95 và EXPLAIN trên dữ liệu đại diện (xem [báo cáo chặng 146](../progress/stage-146-catalog-search-performance.md)). Không ép planner để làm đẹp số đo. Từ khóa ngắn có thể scan; theo dõi write amplification, GIN pending list/autovacuum và tốc độ nhập hàng khi dùng dữ liệu thật.