# Chặng 157 — Store integration API

Căn cứ DEC-INT-010–016 tại ADR 0016 và ARC-07 đã duyệt, baseline PR #69 (ce79874). Scope local/test; cờ runtime ORIGIN_INTEGRATION_ENABLED và DB/client enable mặc định tắt. Không thay Origin, không bật production, không nhập dữ liệu thật, không tự nghiệm thu Schedule.

## Handoff 158

- Chín endpoint integration được đăng ký thực, machine OAuth2 scope độc lập, Admin/Staff phiên trình duyệt không dùng được. Admin GET/PATCH /api/v1/settings/origin cấu hình kho hoạt động và ngưỡng, optimistic revision, audit, không cho bật integration qua endpoint. DB enable và machine client cần provisioning của môi trường. Không chứa secret.
- Snapshot nhất quán theo stable Store SKU UUID, 500 bản ghi/trang, ETag/pagination opaque. Trang cuối cấp cả deltaCursor (catalog/changes) và eventCursor (/events) ở snapshotWatermark; không dùng raw watermark làm cursor. 410 => full snapshot, thay phiên bản thiết lập kho/ngưỡng hoặc cursor quá hạn. Ảnh [] nếu chưa có nguồn web-approved, không lộ S3. Thiếu bằng chứng tồn => unknown / không được đặt. Chỉ giá chung, trạng thái, không số tồn/giá vốn.
- Checkout validate không giữ hàng. Store create khóa canonical order/key và SKU/kho, kiểm lại giá/tồn, ghi booking OPEN, phí giao bắt buộc (0 rõ ràng), prepaid 0, giảm giá coupon vào pricing snapshot, đối chiếu tổng bằng integer. Khách active duy nhất gắn; không có tạo theo policy; trùng hoặc inactive giữ customer_id NULL, cảnh báo và immutable recipient snapshot. Replay nguyên kết quả đầu, mismatch 409. Order lookup/cancel scoped identity; couponRestorable true chỉ hủy khi chưa từng tạo invoice. Mở chuyển web booking qua luồng giao hàng trên Store, không POS/ghi nhận giả.
- Outbox 101 dùng dirty aggregate theo transaction + version khóa riêng aggregate; relay cấp sequence prefix sau commit; rollback không có sự kiện. Poll /events 15–30s, drain hasMore, skip version cũ, dedup event ID, order scope. Giữ 30 ngày, dọn prefix đã publish, không xóa pending, mapping/idempotency. Cache invalidation qua settings revision. Six-state projection includes true return only, invoice cancellation can reopen pending.
- Đối soát GET manifest consistent, nightly Store 02:00 giờ VN; local immutable report and Admin alert for verified coverage/lag/missing projection. No cross-system drift claim until Origin actually compares manifest using same scope and watermark; Origin 158 does comparison and persistent alert. Không tự sửa data.
- Hash catalog projection: SHA256 UTF-8 JSON sorted top-level keys ASCII/lexicographic, values from exact Store projection. Order totals hash: SHA256 ordered JSON fields subtotalVnd, discountVnd, shippingFeeVnd, prepaidVnd, totalVnd, all decimal strings. Version/status compare separately. See docs/progress/stage-157-4-reconciliation.md.

## Local evidence

- 157.1 authenticated HTTP and actual rate limit, 10,003 SKU / 21 pages / 11.934s (plus demand draft→OPEN→cancel and price drift test). Test-only data.
- 157.2 3/3 HTTP: last-item race, same/different key replay, changed body, scope, cancellation, phone policy walk-in, exact locked shipping fee/recipient, amount validation. Chromium 390px 1/1 mock API branch (actual form POST excludes fake customerId).
- 157.3 4/4 canonical database fixture: rollback, version race, tombstone and cursor scope/retention, six statuses through actual business service flows; focused disabled-feed test 1/1.
- 157.4 integrated real HTTP/JWT/DB 2/2: stable snapshot, identity-safe manifest, nightly lock, immutable audit and Admin access. Dashboard Admin alert mock Chromium 3/3; visible issue counts, staff no call, disabled hidden.
- Admin settings 1/1 real HTTP/DB: staff/anonymous denied, active warehouse/threshold revision, audit only once, no enable path.

Integrated regression: 8 suites / 63 tests passed (catalog, orders, events, reconciliation, settings, security, delivery, POS). Ninth suite initial collection failed due root test dependency resolution; corrected the migration-target fixture and reran actual disposable Keycloak/PG: 4/4 passed. Combined 67 tests passed cumulatively, not a single 67/67 run. Unit 103/103, workspace lint/typecheck/build checked in local scope; Vite chunk-size advisory remains. Production, real data, actual Origin and cutover not verified in this stage.

## Sửa sau review 156.2–158

- `POST /orders/lookup` tra tối đa 200 đơn mỗi lượt, để Origin đồng bộ lại mà không hỏi từng đơn.
- Phát sự kiện chạy vòng lặp riêng trong worker, không còn chờ việc in chứng từ.
- Hủy hóa đơn giao hàng xong thì khách tự hủy được đơn (ADR 0016 mục 2). Đơn đã từng có hóa đơn thì không trả lượt coupon (DEC-INT-014).
- Hóa đơn lập từ đơn website ghi người bán là người lập; Admin sửa được.
- Ánh xạ hàng do Origin giữ và báo. Store không còn báo động vì thiếu ánh xạ.
- Báo cáo tổng mỗi đêm giữ vĩnh viễn; danh sách từng dòng giữ 30 ngày.
