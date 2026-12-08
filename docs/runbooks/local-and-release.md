# Vận hành môi trường local và chuẩn bị phát hành

## Khi local lỗi

- Xem dịch vụ bằng `docker compose -f infra/compose.yaml ps`. Xem log một dịch vụ cụ thể bằng `docker compose -f infra/compose.yaml logs --tail 80 postgres` hoặc thay tên bằng `keycloak` hoặc `storage`.
- Khi API chưa sẵn sàng, kiểm `/health/live` và `/health/ready`, sau đó đối chiếu trạng thái DB và chạy `pnpm db:migrate` nếu schema chưa sẵn sàng.
- Khi đăng nhập báo chưa cấp quyền, kiểm realm, issuer và seed của dev. Mở web qua `http://localhost:5173`, là origin đã đăng ký trong realm.
- Khi phiếu hoàn thành nhưng PDF đang chờ, xem log worker theo job ID và document ID. Kiểm Chromium, quyền bucket và trạng thái job. Worker thử lại lỗi tạm thời và lưu trạng thái thất bại khi hết lần thử.
- Khi Docker Desktop đang dừng, bật ứng dụng và chờ Linux Engine sẵn sàng. Khi pnpm bị Windows từ chối tạo symlink, dùng PowerShell có quyền phù hợp với thư mục repo và giữ store tại `.local/pnpm-store`.

## Chuẩn bị staging và production

- Xây ảnh API/worker từ `infra/docker/server.Dockerfile` bằng build target `api` hoặc `worker`, chạy web tĩnh từ `apps/web/dist`, định tuyến `/api` và `/auth` cùng origin qua HTTPS. Ảnh chạy bằng người dùng không phải root.
- Tạo OIDC client, mapping người dùng và vai trò thực, DB được quản lý và bucket riêng tư. Dùng secret manager hoặc workload identity. Đăng ký callback đúng hostname. Cấu hình riêng thông tin ứng dụng và kết nối bên ngoài theo môi trường.
- Chạy migrations bằng job một lần với quyền DDL. Sau khi triển khai, kiểm health, đăng nhập, quyền truy cập và luồng nhập kho mẫu staging. CI và kiểm thử runtime ảnh là hai cổng riêng.
- Trước phát hành dữ liệu thật, cần kiểm chứng backup/PITR, restore, logging/metrics, audit phụ thuộc/ảnh, vòng đời session/job và rollback. Nếu ứng dụng rollback, dùng ảnh cũ còn tương thích schema. Các tác động xuất ra bên ngoài cần đối soát riêng.

- Khi nâng phiên bản Playwright, cập nhật tag image worker và điều kiện kiểm tra phiên bản trong Dockerfile cùng với lockfile. Kiểm tra lại PDF trong container trước khi phát hành.
