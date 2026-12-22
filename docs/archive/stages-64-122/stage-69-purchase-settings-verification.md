# Chặng 69 · Kiểm thử Thiết lập Mua hàng

**Chủ shop đã nghiệm thu chặng 67–69 ngày 18/12/2026.** [PR #12](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/12) đã merge vào `main` tại `94964cb`. Chưa deploy.

- [CI trên 9554c6a](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50285786001) đạt lint, kiểm tra kiểu, unit, tích hợp, 146 UI và hai bản dựng Docker. E2E chung đạt 17, trong đó có ca Trả hàng nhập mở Thiết lập, bỏ qua 16. Hai ca riêng về giá và quyền Staff đều đạt.

- **28 ca UI** gồm 5 ca Thiết lập Mua hàng và 23 ca hồi quy liên quan. Kiểm ba lối vào, bàn phím, quyền Staff, khách chưa đăng nhập và bố cục 390 px. Tìm “Mua hàng” hoặc “MUA HANG” từ Hàng hóa, nhấn Enter đến đúng trang. Từ Mua hàng, tìm “quan ly nguoi dung” để mở trang tương ứng. Không hiện chi phí nhập, Đặt hàng nhập hay Mua dịch vụ. Tìm kiếm không gọi API nghiệp vụ.
- **30 ca integration, PostgreSQL 18**: danh bạ NCC, danh sách/chi tiết và snapshot phiếu nhập, luồng hoàn thành phiếu nhập/trả hàng, tồn và giá vốn, công nợ, ghi khoản chi thực tế, không sinh dòng tiền khi cấn trừ và hoàn tác giao dịch lỗi. Kiểm trực tiếp Fastify không đăng ký các API đại diện cho thiết lập mua hàng/chi phí nhập. Không thay đổi OpenAPI, client sinh hay mã server. Chỉ xác nhận bộ hồi quy liên quan, không đánh dấu toàn bộ TEST-10.
- **1 ca E2E, Chromium → NestJS → PostgreSQL**: lập phiếu nhập, trả hàng, replay và mở trang Thiết lập từ Trả hàng nhập. Chi tiết phiếu nhập, phiếu trả và thẻ kho giống hệt trước/sau khi mở trang.
- **Lint, typecheck và build đạt.** Vite có cảnh báo kích thước bundle. Kiểm thử dùng PostgreSQL loopback riêng, không chạm dữ liệu thật.

Chạy lại:

- `pnpm test:ui purchase-settings.spec.ts goods-settings.spec.ts supplier-directory.spec.ts receipt-workspace.spec.ts purchase-returns.spec.ts`
- `pnpm exec vitest run tests/integration/receipt-workspace-post.test.ts tests/integration/purchase-return-post.test.ts tests/integration/receipt-directory.test.ts tests/integration/purchase-return-directory.test.ts tests/integration/receipt-history-http.test.ts tests/integration/supplier-directory.test.ts --testTimeout 30000` với `TEST_DATABASE_URL` trỏ database thử hậu tố `_test` có locale UTF-8.
- `pnpm test:e2e purchase-return-workspace.spec.ts` trên bộ local E2E hoặc dùng session fixture với database thử đã migrate.
