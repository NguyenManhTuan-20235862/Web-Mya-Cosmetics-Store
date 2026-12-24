# Vận hành local

Đây là hướng dẫn xử lý nhanh môi trường phát triển; quy trình phát hành hiện hành đã gộp vào [trien-khai.md](trien-khai.md). Các hướng dẫn riêng theo migration 002–008 trước đây không còn là quy trình phát hành từng phiên bản; giữ dữ liệu và dùng đúng revision migration mới (không sửa lịch sử).

- Kiểm `docker compose -f infra/compose.yaml ps`. Xem log dịch vụ cụ thể `docker compose -f infra/compose.yaml logs --tail 80 postgres` (thay service phù hợp), không in secret/token/dữ liệu.
- Khi API chưa sẵn sàng, kiểm `/health/live`, `/health/ready`, trạng thái DB; chỉ chạy `pnpm db:migrate` trong môi trường đã xác định.
- Đăng nhập chưa cấp quyền: kiểm realm/issuer/mapping, mở đúng `http://localhost:5173`. Keycloak dev tạo lại container có thể mất tài khoản thêm thủ công; không dùng dev làm production.
- PDF chờ: xem worker theo job/document ID, kiểm Chromium, private bucket, quyền và retry; không xóa chứng từ.
- Docker Desktop cần Linux Engine. pnpm khi Windows từ chối symlink thì dùng thư mục có quyền phù hợp và cache repo. Test ghi chỉ DB local hậu tố `_test`, không dùng dev records.
- Mẫu HTTPS khách thử: [infra/trial](../../infra/trial/README.md). Staging: [infra/staging](../../infra/staging/README.md); cần được cấp phép riêng. Không ghép hai compose.
- Kiểm tra khôi phục staging, login/ảnh, GIN index, rollback giữ schema và quy tắc security: [quy trình triển khai](trien-khai.md). Bằng chứng lịch sử: [chặng 146](../progress/stage-146-catalog-search-performance.md), [chặng 160](../progress/stage-160-handoff.md).
