# Chặng 59 · Nhập hàng, Trả hàng nhập và Kiểm kho

## Kết luận

**CHƯA ĐƯỢC DEPLOY**. Đạt 255/255 ca trong phạm vi hồi quy cục bộ. Chủ shop đã nghiệm thu chặng 59 ngày 17/12/2026. Giữ [cờ tắt Kiểm kho trên production](../../../apps/server/src/bootstrap/app.ts#L44).

## Checklist nghiệm thu ngày 17/12/2026

- [x] [Nhập hàng](receiving-implementation-plan.md) · Nháp chưa có giá, giá 0 và hoàn thành chỉ ghi tồn một lần.
- [x] [Trả hàng nhập](purchase-return-implementation-plan.md) · Chọn phiếu nguồn, chặn trả vượt, chống ghi trùng và kiểm xuất phiếu.
- [x] [Kiểm kho](stocktake-implementation-plan.md) · Quyền mở phiếu từ Thẻ kho, xác nhận cân bằng, đếm lại khi tồn đổi và hủy nháp.
- [x] Hồi quy đạt 37 ca đơn vị, 202 ca tích hợp, 12 ca giao diện và 4 ca xuyên suốt.
- [ ] Ngoài chặng 59 · Đối chiếu đầy đủ tiêu chí và ca hoãn của TEST-03 trước khi đóng toàn cụm.

## Phát hiện đã xử lý

- Blocker · [Thẻ kho](../../../tests/integration/receipt-history-http.test.ts#L45) dùng thêm migration 032 và 033 trong dữ liệu thử. [Ca quyền](../../../tests/integration/receipt-history-http.test.ts#L317) xem trước, cân bằng rồi kiểm quyền xem chứng từ trên thẻ và CSV.
- Major · [API](../../../apps/server/src/modules/stocktake/finalize.ts#L21) và [giao diện](../../../apps/web/src/features/stocktake/StocktakeFinalize.tsx#L43) yêu cầu phiên bản phiếu, mã thao tác và mã xem trước. [Ca kiểm](../../../tests/integration/stocktake-drafts.test.ts#L119) chặn thiếu từng trường, thiếu cả ba, mã xem trước sai và tồn cũ. Gửi lại cùng yêu cầu chỉ ghi một lần.
- Minor · [Xuất phiếu trả](../../../tests/integration/purchase-return-export.test.ts#L73) tăng thời gian chuẩn bị riêng lên 60 giây. Giữ nguyên giới hạn thực thi từng ca. Cả bốn ca chạy trong lượt tích hợp chung.

## Chưa kiểm chứng được

Không thử trên dữ liệu thật, không kiểm phát hành hoặc kiểm phụ thuộc qua mạng. Chỉ chạy UI và E2E liên quan ba trang kho. Không thêm migration. Khi phát hành cần bảo đảm dữ liệu đã có cấu trúc 032–036. Cập nhật ứng dụng gọi API trước khi bật kiểm tra bắt buộc vì yêu cầu cũ thiếu trường sẽ nhận 422. Nếu cần quay lại, giữ tắt Kiểm kho và khôi phục bản ứng dụng cùng API tương thích, giữ nguyên dữ liệu đã ghi.

## Lệnh đã chạy và kết quả

- Get-Content, rg, git status, git diff --check và đọc trực tiếp tệp mới để rà thay đổi và nơi gọi. Kiểm tra khoảng trắng đạt.
- docker desktop status, docker desktop start và docker compose -p mya-stage59-a7dd31 --file infra/compose.yaml up --pull never --no-build -d --wait dựng bộ thử riêng. Khởi tạo bằng migrate, storage-dev, seed-dev --e2e.
- pnpm run api:generate, lint, typecheck, build, test:unit đạt. 37/37 ca đơn vị. Vite còn cảnh báo dung lượng gói.
- vitest run tests/integration --testTimeout 30000 --maxWorkers=3 đạt 202/202 trên mya_test, 40 tệp.
- playwright test --config playwright.ui.config.ts --workers=3 cho receipt-workspace, purchase-return-xlsx, purchase-returns, stocktake-xlsx và stocktake-production đạt 12/12.
- node .local/stage35/check59.mjs e2e f8b51a00 đạt ba luồng kho. Ca stocktake-finalize yêu cầu cổng 5191 nên bỏ qua lượt chung. node .local/stage35/mobile59.mjs e2e a7dd3100 chạy riêng đúng cổng đạt 1/1 ở 420 px.
- docker compose -p mya-stage59-a7dd31 --file infra/compose.yaml down --volumes dọn bộ thử riêng. docker ps -q và docker desktop stop trả máy về trạng thái ban đầu.
