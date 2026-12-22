# Chặng 147 · OPS-03 + DATA-01 — Chuẩn bị staging và rehearsal khôi phục

Ngày 22/12/2026 · nền `0a3afb5` (migration 065) · chỉ local với dữ liệu tổng hợp. Chưa thay đổi production, chưa đọc .env/bản backup Origin, chưa push/PR.

## 1. OPS-03: kết quả diễn tập local

**Đạt kỹ thuật local; OPS-03 staging thật vẫn mở.** Dùng PostgreSQL 18/ICU vi mới tạo, loopback, tên DB hậu tố _test; API Fastify/NestJS thực qua HTTP inject, worker PDF thực bằng Chromium và AWS SDK S3 **fixture HTTP local file** (không phải RustFS/S3 thật). Dùng mã user/session fixture, không phải Keycloak thực. Migration 001–065 chạy trên DB trống, 10.000 SKU (gồm số âm đầu kỳ thử), rồi pg_basebackup, phát sinh giao dịch trước target, tạo named restore point, tạo SKU/phiếu/PDF sau target, archive WAL, stop primary mô phỏng sự cố, copy backup vào cluster riêng và bucket fixture riêng, replay WAL tới đúng point, promote rồi đối chiếu.

| Chỉ tiêu | Trước mốc khôi phục | Sau |
|---|---:|---:|
| SKU | 10.000 | 10.000 |
| Bảng public được đối soát count + hash dữ liệu | 86 | 86/86 khớp |
| Dòng số dư kho | 3 | 3 |
| Tồn ròng | 10 (4 + 8 − 2) | 10 |
| Giá trị tồn thử (VND) | 25.600,000000 | 25.600,000000 |
| Dòng Sổ quỹ / tiền ròng VND | 7 / 14.000 | 7 / 14.000 |
| Tài liệu PDF / object (bản Admin, Staff) | 2 / 3 | 2 / 3; SHA-256 khớp |
| SKU/chứng từ/PDF phát sinh sau mốc | Có ở nguồn (4 object sau mốc) | Vắng mặt; 3 object đúng mốc |
| Kiểm API | Health, catalog, phiếu nhập/trả, kiểm kho, hóa đơn, trả bán, vận đơn, reconciliation, PDF | Khớp; PDF thiếu phiên 401, Staff thiếu quyền 403, Staff có quyền xem bản phù hợp |

Giao dịch tổng hợp trước mốc gồm POS bán/hoàn, phiếu nhập thanh toán một phần, trả nhập giảm công nợ, kiểm kho cân bằng, đặt cọc/hoàn cọc, hóa đơn giao hàng/lấy hàng/xác nhận thu COD và phí tách riêng. Retry mã thao tác nhiều lần không thay đổi tồn/tiền/chứng từ. Không tự suy số liệu thật.

- Base backup vật lý: **8,487 giây**.
- RTO local (từ mô phỏng sự cố, bao gồm stop primary, copy backup DB và object, replay/promote, kiểm đủ tất cả bảng/quyền/PDF/health): **31,635 giây**, dưới mục tiêu 30 phút.
- Restore point UTC 2026-12-22T06:21:24.6808536Z; incident UTC 2026-12-22T06:21:41.7059873Z, mục tiêu rõ ràng; chênh lệch mô phỏng ~17,025 giây, không coi là SLA RPO của staging.
- Tổng bytes ba PDF: 145.758; SHA-256 manifest: `ac932180babc93e2d6086c54653999c4d1dd80710234ad960d7ce7a8dbbd52cd`. Mỗi file đối chiếu hash trong document/key và hash tải API, không lưu lại dữ liệu hay secret. Cluster, WAL, bucket fixture đã được dừng/xóa sau khi thành công.

Tái lập tại checkout có PostgreSQL 18 native và Chromium cài sẵn: `powershell -File tests/fixtures/run-stage-147-recovery.ps1` (PowerShell đang mở có thể gọi trực tiếp). Script tự giới hạn DB loopback, tên DB riêng và đường dẫn dưới .local của checkout; không mở .env, không kết nối mạng ngoài, chỉ giữ artifacts khi lỗi hoặc chủ động truyền KeepArtifacts. Không chạy trên server đang dùng port test; không khôi phục đè.

## 2. Chuẩn bị staging

- [x] Thêm [reference compose/env và runbook](../../infra/staging/README.md): project/volume riêng, PG, Keycloak với DB riêng, RustFS, API, worker, profile migration độc lập, secret trống và runtime DB role tách owner; các port loopback riêng. Không dùng dev realm/demo password. Không ghi đè feature gate production.
- [x] `docker compose --env-file infra/staging/staging.env.example -f infra/staging/compose.yaml config --quiet` đạt với giá trị **giả trong process**. Không start stack.
- [ ] Staging thật: Docker Linux Engine local không kết nối được; chưa có hostname TLS/staging account/pinned image, Keycloak realm+policy, bucket private/versioned/backup và PITR chính thức. Chưa thử actual S3/Keycloak/worker trong container. Cần host, quyền và snapshot được duyệt. Thực hiện nghiệm thu RTO/RPO, phục hồi DB/Identity DB/bucket riêng qua đúng dịch vụ do staging cung cấp; so khớp số liệu trước/sau và chạy browser qua realm thật, kiểm module production gate không tự bật. Cấu hình reference không triển khai sẵn reverse proxy, TLS DB/S3, archival offsite hay secret manager.

## 3. DATA-01

- [x] [Hợp đồng audit và mapping nguồn](stage-147-data-audit.md), tool `scripts/audit-cutover-data.mjs`: file JSON chuẩn hóa chỉ định rõ, read-only, đếm/lập refs mã sai/trùng barcode/SKU, tồn thiếu/âm, HSD và vốn thiếu/0/sai; chênh lệch liên nguồn và candidate ưu tiên vốn theo ADR 0010. Không write/import, không tự merge hoặc quyết định lô hết hạn.
- [x] Đối chiếu schema mã nguồn Origin/ADR Store; tìm metadata nguồn xuất trong project. Dump backup cũ không được đọc vì không được chỉ định làm nguồn chuyển đổi, file Audit/Schedule không là dữ liệu SKU.
- [ ] Nguồn thật: chưa có **hai bản xuất SKU hàng hóa Origin + KiotViet được xác nhận**, cùng thời điểm dự kiến cutover. Chưa có số SKU trùng, tồn âm, HSD, vốn thiếu trên thật; không báo 0 hoặc lấy số liệu thử làm thực. Cần file xuất đã lọc PII (SKU/barcode, đơn vị, tồn, vốn, thông tin lô/HSD Origin) và mốc/định dạng. PM-19/DATA-02–04 xử lý mapping và disposition sau khi duyệt.

## Kết luận

**Chặng 147 đã hoàn tất phạm vi chuẩn bị và rehearsal local; chưa đủ điều kiện đóng OPS-03 và DATA-01.** Không gọi staging/production đã phát hành. Chỉ bước tiếp theo khi có đúng môi trường và dữ liệu được duyệt; không tự sửa Schedule thành nghiệm thu.

## 4. Kiểm chứng cuối

- `tests/fixtures/run-stage-147-recovery.ps1`: chạy thành công whole local native rehearsal; RTO 31,635 giây, after-target marker/PDF vắng mặt và cả cluster/fixture object được dọn (ST147_TEMP_REMOVED true).
- Compose reference `config --quiet`: đạt với fixture env; không gọi up. `node scripts/audit-cutover-data.mjs --input <ví dụ tổng hợp>`: đạt, một SKU hết hạn/3 đơn vị từ ví dụ, candidate giá vốn ưu tiên KiotViet, không coi fixture là nguồn thật.
- Unit 85/85 (bao gồm 3 ca mới DATA-01); sau bổ sung expiryCoverage/null cho nguồn không có lô, chạy lại 3/3 ca audit và ESLint hai file đã sửa. Lint toàn repo, typecheck, build đạt (cảnh báo bundle cũ). Không sửa logic ứng dụng ở chặng này.
- Chờ người dùng chỉ định staging và hai bản xuất được phép; giữ OPS-03/DATA-01 mở cho đến khi có bằng chứng thực.