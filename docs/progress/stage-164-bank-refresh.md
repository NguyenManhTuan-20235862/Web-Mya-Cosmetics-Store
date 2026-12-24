# Chặng 164.1b — Đổi tài khoản nhận tiền của bản in

## Phạm vi và đo trước sửa

- Bộ dữ liệu SQL tổng hợp do fixture 164.1 tạo trên PostgreSQL `_test`: khoảng 40.000 hóa đơn, 80.000 phiên bản khổ in hóa đơn ban đầu, khoảng 2.000 hóa đơn còn phải thu.
- Trên phiên bản main `854a10d` (migration 088), lần đổi tài khoản mặc định qua **POST /cashbook/accounts** trả HTTP 201 sau **56,863 giây** (56.862,76 ms, số đo của fixture hiệu năng 164.1), vượt mục tiêu dưới 1 giây. Đây là một lần đo thực tế, không phải p95. Số đo sau tối ưu và tải đồng thời lấy từ báo cáo benchmark cùng fixture của 164.1; không suy từ ca kiểm chức năng.
- Không sửa migration đã vào main, không dùng dữ liệu hoặc khóa thật, không bật production.

## Cách triển khai

Migration 111 thay deferred callback của 088 bằng cập nhật một dòng trạng thái đích nhận tiền và generation/cursor. Đổi mặc định/xóa mặc định chỉ ghi lịch công việc; thay ghi chú không đổi generation. Filter ngân hàng hợp lệ đồng nhất catalogue VietQR V1 của migration 092. Worker riêng xét tối đa 12 nguồn/lô theo keyset; chỉ bản mới nhất của hóa đơn còn phải thu hoặc có QR không còn phù hợp được capture lại bằng hàm nghiệp vụ hiện hành. Không sửa snapshot, PDF, tiền, công nợ, tồn đã ghi. Hóa đơn đã thu và nợ hãng không phải khoản khách phải trả. Đọc cả nhãn tổng lịch sử 085 và 088; không tạo QR khi đã hủy/chuyển hoàn hoặc số tiền ngoài giới hạn VietQR.

Worker lấy advisory lock không chờ ở cấp hàng đợi và cấp nguồn (cùng lock với capture hiện hữu); không giữ khóa dòng trạng thái trong lúc capture. Đổi ngân hàng lần nữa tăng generation, đặt lại cursor; batch cũ không được cập nhật tiến độ của generation mới. Quét đối chiếu định kỳ 1 phút để nhặt nguồn bị khóa hoặc transaction cũ đến muộn.

Trong khi chờ capture, endpoint danh sách bản in trả **PENDING** hiệu lực với id/sourceVersion hiện tại thay vì READY QR cũ. Trang đọc tiếp tục polling. Tải PDF trực tiếp kiểm quyền/phiên bản và đích nhận tiền, trả 409 `PRINT_SUPERSEDED` nếu QR cũ, kiểm lại sau fetch object trước khi gửi; chặn cả link cũ đang mở. Bản tải trước khi thay đổi và vật lý đã in không thể thu hồi.

Migration down từ chối nếu còn snapshot mới nhất không khớp đích hiện hành; khôi phục chính xác hàm/trigger 088. **Không rollback chỉ ảnh API/worker cũ và giữ 111**: bản cũ không có chặn QR cũ và worker 111. Ngừng thao tác ghi/in, chờ hàng đợi không còn bản stale, dừng worker rồi down migration 111 và kiểm lại trước khi dùng bản cũ; nếu down từ chối thì không đưa bản cũ vào phục vụ. Các snapshot/PDF phát sinh không bị xóa.

## Bằng chứng kiểm cục bộ

Worktree riêng dựa trên `854a10d`, PostgreSQL 18.4 Docker tạm cổng loopback riêng 55467, tên DB hậu tố `_test`, một worker, đã dọn container/volume đúng nhãn fixture. API thật qua Nest/Fastify, dữ liệu tổng hợp; renderer Chromium thật, test print dùng kho object giả trong bộ nhớ để kiểm SHA/byte/stream, không phải test quyền lưu trữ RustFS (164.2c kiểm riêng).

| Kiểm tra | Kết quả |
|---|---|
| `vitest run tests/integration/print-snapshots.test.ts --maxWorkers=1 --testTimeout 30000` | **9/9 đạt**, không skip. PDF A4/K80 và bản thử; snapshot và file cũ bất biến; giá trị QR theo tài khoản mới và byte PDF thực tế được worker render, tải, đối chiếu SHA. Race lúc fetch object cũ trả 409 và đóng stream. Kiểm xóa ngân hàng mặc định, ngân hàng không hỗ trợ, sửa ghi chú không tạo generation, quyền xem/tải, lô tối đa 12, reset cursor, nguồn đang khóa được quét lại, nhãn tổng cũ và down từ chối stale / phục hồi chính xác hàm cũ. |
| `vitest run tests/integration/delivery-workspace.test.ts tests/integration/carrier-shortfall-migration.test.ts --maxWorkers=1 --testTimeout 30000` | **22/22 đạt** (21 + 1), không skip; sau ghi nợ hãng, đổi ngân hàng và drain worker không tạo phiên bản bản in hóa đơn nợ hãng. Hồi quy thu COD, trả, hoàn tiền và migration. |
| `pnpm --filter @mya/server typecheck`; ESLint trên tệp thay đổi | Đạt ở lần kiểm code; client sinh lại từ OpenAPI, không đổi cấu trúc endpoint. |

Lần chạy chọn 3 ca SQL/API trước đó đạt 3/3 (6 ca không được chọn, không cộng vào tổng cuối). Chạy riêng ca nợ hãng thiếu số dư được tạo bởi các ca trước; chạy toàn file với timeout mặc định Vitest 5 giây có ba ca tài chính cũ quá 5 giây khi máy bận. Sau đó chạy lại toàn file với timeout 30 giây đúng script integration của repo, đạt toàn bộ; không sửa nới ngưỡng trong mã/config.

Kiểm thời gian dưới 1 giây cần số đo benchmark sau trên 40.000 hóa đơn; kết quả local chức năng ở trên không đồng nghĩa CI, nghiệm thu khách, hoặc cho phép deploy.
