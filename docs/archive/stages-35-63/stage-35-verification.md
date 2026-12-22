# Chặng 35 · Thiết lập Hàng hóa · 17/12/2026

## Kết luận

**CHƯA ĐƯỢC DEPLOY**. Đã sửa hai lỗi và đạt 290/290 ca hồi quy cục bộ. Chưa xác minh môi trường triển khai. [Checklist](../../progress/goods-settings-checklist.md) đã lập đủ 105 tiêu chí và 10 ca bổ sung. Chủ shop đã nghiệm thu phạm vi chặng 35 (SGO001–010). FE-01, FE-04 và BE-04 vẫn còn phần việc khác.

## Phạm vi đã kiểm

- FE-01 · [Điều hướng](../../../apps/web/src/app/App.tsx#L108) lọc theo quyền. [Phiên](../../../apps/web/src/app/session.ts#L30) chỉ bật thiết lập cho Admin. Staff được phép tạo hàng vẫn bị chặn khi nhập URL. Menu hẹp, bàn phím và hiển thị theo quyền có ca hồi quy ở [Dashboard](../../../tests/ui/dashboard.spec.ts#L63).
- BE-04 · Dùng API đọc đơn vị, thuộc tính và ba loại danh mục tại [trang tổng](../../../apps/web/src/features/attributes/GoodsSettings.tsx#L22). Đếm số mục trả về, không cộng số SKU. Giữ quyền đọc và tạo nhanh trên form Hàng hóa. Không thêm endpoint, migration hay quyền mới. Xem [ca kiểm API trước đây](../../../tests/integration/catalog-settings-http.test.ts#L99).
- FE-04 · [Kiểm thử trang tổng](../../../tests/ui/goods-settings.spec.ts) dùng dữ liệu mô phỏng. Không ghi kho, giá vốn hoặc cấu hình mới. Lô và hạn sử dụng vẫn tắt.

## Đã sửa và kiểm lại

- [Đơn vị tính](../../../tests/ui/units.spec.ts#L79) và [Nhập hàng](../../../tests/e2e/receiving.spec.ts#L31) chọn Đơn vị tính từ thanh điều hướng trang tổng. Đã qua kiểm tồn kho, thẻ kho và PDF.
- [Đăng xuất](../../../apps/web/src/app/session.ts#L50) dùng client sinh từ [OpenAPI](../../openapi.yaml#L13). [Kiểm quyền](../../../tests/integration/rbac.test.ts#L126) đạt với 401, 403 và 204.
- [SGO006 và SGO008](../../../tests/ui/goods-settings.spec.ts#L100) kiểm tìm không dấu, Enter đưa tiêu điểm vào Thương hiệu, tạo mục đầu và cập nhật số đếm. [Ba danh mục](../../../apps/web/src/features/attributes/GoodsSettings.tsx#L26) dùng chung hộp thoại tạo nhanh. Đơn vị và thuộc tính có nút thử lại khi tải lỗi.

## Hai lỗi hồi quy đã được duyệt sửa

- [Chuyển nhóm SKU](../../../apps/server/src/modules/catalog/product-variants.ts#L174) kiểm tra SKU đã có nhóm ngay sau khi khóa hàng và trước khi cấp mã. Yêu cầu chuyển nhóm trùng nhận 409 PRODUCT_ALREADY_GROUPED theo OpenAPI. Các thao tác khác vẫn kiểm nhóm thay đổi. [Ca đồng thời](../../../tests/integration/related-sku-create.test.ts#L163) kiểm chỉ một yêu cầu thành công, gửi lại vẫn bị từ chối và nhóm chỉ có hai SKU.
- [HH21](../../../tests/e2e/receiving.spec.ts#L806) cuộn ảnh tải chậm vào vùng xem, kiểm kích thước ảnh trước khi giải mã và giữ bước kiểm bỏ ảnh. Giữ nguyên giới hạn 90 giây.

## Chưa kiểm chứng

Chưa kiểm toàn bộ tám phân hệ, từng đích tìm kiếm, tạo nhanh cả ba loại với dữ liệu thật hoặc môi trường triển khai. Chưa kiểm phụ thuộc qua mạng.

## Lệnh và kết quả trước khi sửa hai lỗi hồi quy

- Get-Content, rg, Select-String, Get-ChildItem, git diff, git diff --check để rà cấu hình, thay đổi và nhật ký. Có cảnh báo xuống dòng trên tệp có sẵn.
- pnpm run api:generate, lint, typecheck, build và test:unit đạt. 33/33 ca đơn vị. Vite cảnh báo dung lượng gói.
- playwright test --config playwright.ui.config.ts --output=test-results/full --workers=3 đạt 101/101. Có cảnh báo kết nối cổng 3000 khi chạy mô phỏng.
- docker desktop status ban đầu chưa chạy. docker desktop start, docker ps, docker images, docker image inspect và docker compose -p mya-stage35-f8b51a --file infra/compose.yaml up --pull never --no-build -d --wait tạo bộ thử riêng từ ảnh cục bộ. Chạy migrate, storage-dev, seed-dev --e2e thành công trong bộ thử.
- vitest run tests/integration --testTimeout 30000 với 3 tiến trình gặp ETIMEDOUT, 3 lỗi và 142 bỏ qua. Chạy lại với 4 rồi 2 tiến trình trên mya_test đều đạt 144/145, không bỏ qua.
- node .local/stage35/run.mjs e2e f8b51a00 chạy receiving.spec.ts đạt 10/11. node .local/stage35/image.mjs e2e f8b51a00 chạy riêng HH21 vẫn hết 90 giây tại dòng 806.
- docker compose -p mya-stage35-f8b51a --file infra/compose.yaml down --volumes đã dọn bộ thử riêng. docker ps -q không còn dịch vụ chạy, docker desktop stop đã dừng Docker.

## Hồi quy sau sửa

- Dựng lại bộ thử riêng bằng docker desktop start và docker compose up như trên. Kiểm tra dịch vụ bằng docker ps. Rà mã gọi bằng rg, Get-Content, git status, git diff và git diff --check.
- pnpm run lint, typecheck, build và test:unit đạt, 33/33 ca. Vẫn có cảnh báo kích thước gói.
- vitest run tests/integration --testTimeout 30000 đạt 145/145 ở cả hai lượt --maxWorkers=4 và --maxWorkers=2.
- playwright test --config playwright.ui.config.ts --output=test-results/full2 --workers=3 đạt 101/101.
- node .local/stage35/run.mjs e2e f8b51a00 đạt 10/11 lượt đầu. HH21 đạt trong 3,3 giây. Ca đầu hết thời gian chờ ô đăng nhập khi Keycloak khởi động. Chạy lại cùng lệnh sau khi dịch vụ sẵn sàng đạt 11/11 trong 33,8 giây, gồm HH21 trong 2,7 giây.
- docker compose down --volumes trên dự án thử mya-stage35-f8b51a đã dọn dữ liệu thử. docker ps -q và docker desktop stop trả máy về trạng thái ban đầu.
