# Chặng 142 · CI và review sổ kho, quyền, migration

Ngày 22/12/2026 · Store `main` tại `e388fbedb5c7af07ccb743d4291848e80b704fbf`. Phạm vi là phiên bản ứng dụng đã merge PR #36. Chặng này chỉ cập nhật hồ sơ.

## Kết luận

- [x] **OPS-02 · dòng 27** — [CI trên main](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50883519363) đạt sau sự kiện push. [README](../../../README.md#L84) đã liên kết kết quả và cấu hình chạy.
- [x] **REV-01 · dòng 56** — Đã đối chiếu ba nhóm bên dưới. Không còn Blocker đã biết trong phạm vi review này. 15/15 ca trọng tâm đạt trên cùng phiên bản.
- [x] **Chủ shop nghiệm thu** — Đã xác nhận cả hai việc ngày 22/12/2026. TEST-01 đã nghiệm thu ở [chặng 141](stage-141-schedule-checklist.md#L7).

**CHƯA ĐƯỢC DEPLOY**. Chưa xác minh khôi phục trên staging và độ bao phủ quyền của các API bổ sung. Đây là phần còn mở của OPS-03 và việc rà thêm sau SEC-02.

## Bằng chứng trên cùng phiên bản

[Job CI](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50883519363/job/157061095597) đã chạy sinh và so sánh client, lint, kiểm kiểu, build, audit, migration, kiểm thử, dựng hai image API và worker, kiểm Chromium trong cả hai image. Bước chẩn đoán Docker chỉ chạy khi lỗi nên được bỏ qua.

| Nhóm | Kiểm tra | Kết quả |
|---|---|---|
| Ghi sổ | [Hoàn thành phiếu](../../../apps/server/src/modules/receiving/receipts.ts#L102) khóa phiếu trong giao dịch. [Ghi kho](../../../apps/server/src/modules/inventory/post.ts#L145) khóa số dư theo SKU. [Migration 013](../../../apps/server/migrations/013-inventory-posts.ts#L11) ràng buộc chứng từ và khóa gửi lại. | [9/9](../../../tests/integration/inventory-post.test.ts#L80) gồm cạnh tranh, lệnh trùng, ghi nhiều SKU, kiểm phiên bản, tồn có dấu, giá vốn, trả hàng, rollback và retry. [Phiếu nhập](../../../tests/integration/receiving.test.ts#L91) kiểm thêm hoàn thành đồng thời. |
| Quyền | [Phạm vi phiếu](../../../apps/server/src/modules/receiving/receipt-directory.ts#L38) so sánh an toàn khi chưa gán nhân viên. [Migration 014](../../../apps/server/migrations/014-account-permissions.ts#L28) có chỉ mục người tạo và người được giao. | [4/4](../../../tests/integration/rbac.test.ts#L101) kiểm 401/403, Origin, quyền trong phiên, dữ liệu nhạy cảm, phạm vi phiếu, PDF và thẻ kho. Ca E2E cấp rồi thu hồi quyền trên DB trống cũng đạt. |
| Migration | [009–010](../../../tests/integration/inventory-migrations.test.ts#L4) dựng lại lịch sử và giá vốn. Đã dùng kết nối DB của server trong test. | [2/2](../../../tests/integration/inventory-migrations.test.ts#L62) giữ đúng dữ liệu ba SKU khi trùng thời điểm và từ chối lịch sử sai mà vẫn giữ cấu trúc cũ. Hai ca này chỉ kiểm 009–010. |

CI đạt 74 unit, 187 UI và 289 tích hợp, bao gồm 15 ca trên. E2E chung đạt 19, bỏ qua 26. Các bước riêng về bảng giá, quyền Staff, giao hàng, trả hàng bán và nhân viên lần lượt đạt 1, 1, 1, 5 và 1 ca. Chưa quy đổi các bước riêng thành số ca bỏ qua đã được bù.

## Đối chiếu thay đổi và quay lui

- [Chặng 3](../stages-01-34/stage-3-verification.md#L19) đã đối soát bản thử 008 lên 009–011, gồm liên kết nhà cung cấp. Lỗi import Kysely trong test đã được xử lý. Không dùng kết quả cũ thay cho việc phục hồi staging.
- [Chặng 4](../stages-01-34/stage-4-verification.md#L16) ghi nhận đã sửa đối chiếu UUID, đếm đơn vị quy đổi và trạng thái bộ lọc. [012](../../../apps/server/migrations/012-product-units.ts#L71) lưu lượng cơ bản theo hệ số. Cần cửa sổ bảo trì cho dữ liệu cũ.
- [Chặng 5](../stages-01-34/stage-5-verification.md#L17) đã xử lý cờ hoàn thành khi chưa gán người phụ trách, chỉ mục, kiểm quyền giao diện và dữ liệu thử Staff. [014](../../../apps/server/migrations/014-account-permissions.ts#L4) chuyển vai trò khác Admin thành Staff. Cần kiểm tra chủ shop và đối soát quyền sau chuyển đổi.
- CI đã chạy chuỗi migration trên môi trường thử. Khi nâng cấp dữ liệu cũ, dừng ghi và worker, sao lưu, thử phục hồi cô lập và đối soát tồn, giá vốn, chứng từ, quyền. Nếu chưa mở ghi, khôi phục bản sao cùng phiên bản ứng dụng tương ứng. Nếu đã phát sinh giao dịch, giữ bản hiện tại và đối soát phần mới trước khi chuyển lại theo [phương án chặng 5](../stages-01-34/stage-5-verification.md#L47).

## Chưa kiểm chứng

- [Bước audit](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50883519363/job/157061095597#step:12:1) báo một cảnh báo mức thấp. Log chỉ có tổng số, chưa xác định gói, phiên bản và khả năng ảnh hưởng. Cần xem báo cáo audit đầy đủ trước khi kết luận về gói này.
- Chưa đối chiếu riêng 26 ca E2E bị bỏ qua, chưa kiểm tải thật và chưa diễn tập trên dữ liệu production. Các ca RBAC trên chỉ chứng minh phạm vi đã thử.

## Lệnh và kết quả

- `git status -sb`, `git log -3 --oneline`, `git rev-parse HEAD`, `git diff --stat` xác định phiên bản và các tài liệu có sẵn.
- `gh run list --workflow ci.yml --branch main`, `gh run view 50883519363 --json jobs` và `gh run view 50883519363 --log` xác nhận kết quả trên GitHub. Không chạy lại CI hay migration cục bộ.
- `rg`, `Get-Content` và `Get-ChildItem` đối chiếu workflow, hồ sơ cũ, mã và test. Đường dẫn cũ inventory/receive.ts không còn, đã kiểm đường gọi thực tế qua receiving/receipts.ts và inventory/post.ts.
