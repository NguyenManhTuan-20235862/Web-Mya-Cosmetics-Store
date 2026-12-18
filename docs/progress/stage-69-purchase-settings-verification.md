# Chặng 69 · Kiểm thử Thiết lập Mua hàng

Đã kiểm cục bộ với tài khoản và cơ sở dữ liệu thử. Chưa nghiệm thu bởi chủ shop và chưa triển khai.

- **27 ca UI**: 4 ca mới kiểm Admin đi từ sidebar và ba danh sách (kể cả phím Enter), Staff có quyền nghiệp vụ vẫn không thấy lối vào và không mở được URL trực tiếp, người chưa đăng nhập bị chặn, màn hẹp không tràn và không có form hay yêu cầu API nghiệp vụ. 23 ca hồi quy ở Thiết lập Hàng hóa, Nhà cung cấp, Nhập hàng và Trả hàng nhập cũng đạt. Ca Admin được chạy lại sau khi hai tiến trình Playwright tranh thư mục dấu vết; lần chạy lại cả 4 ca mới đều đạt.
- **30 ca integration, PostgreSQL 18**: danh bạ NCC, danh sách/chi tiết và snapshot phiếu nhập, luồng hoàn thành phiếu nhập/trả hàng, tồn và giá vốn, công nợ, ghi khoản chi thực tế, không sinh dòng tiền khi cấn trừ và hoàn tác giao dịch lỗi. Kiểm trực tiếp Fastify không đăng ký các API đại diện cho thiết lập mua hàng/chi phí nhập. Không thay đổi OpenAPI, client sinh hay mã server. Chỉ xác nhận bộ hồi quy liên quan, không đánh dấu toàn bộ TEST-10.
- **1 ca E2E, Chromium → NestJS → PostgreSQL**: lập phiếu nhập, trả hàng, replay và mở trang Thiết lập từ Trả hàng nhập. Chi tiết phiếu nhập, phiếu trả và thẻ kho giống hệt trước/sau khi mở trang.
- **Lint, typecheck và build đạt.** Vite có cảnh báo kích thước bundle. Kiểm thử dùng PostgreSQL loopback riêng, không chạm dữ liệu thật.

Chạy lại:

- `pnpm test:ui purchase-settings.spec.ts goods-settings.spec.ts supplier-directory.spec.ts receipt-workspace.spec.ts purchase-returns.spec.ts`
- `pnpm exec vitest run tests/integration/receipt-workspace-post.test.ts tests/integration/purchase-return-post.test.ts tests/integration/receipt-directory.test.ts tests/integration/purchase-return-directory.test.ts tests/integration/receipt-history-http.test.ts tests/integration/supplier-directory.test.ts --testTimeout 30000` với `TEST_DATABASE_URL` trỏ database thử hậu tố `_test` có locale UTF-8.
- `pnpm test:e2e purchase-return-workspace.spec.ts` trên bộ local E2E hoặc dùng session fixture với database thử đã migrate.
