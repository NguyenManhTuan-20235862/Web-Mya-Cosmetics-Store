# Chặng 10 · Ảnh hàng hóa HH21 · 16/12/2026

**Phần ảnh HH21 đã kiểm tra cục bộ, chờ chủ shop nghiệm thu. Chưa deploy.**

- Tạo hàng đơn, tạo nhiều biến thể và thêm SKU cùng loại tải ảnh theo từng SKU. Mở form sửa để thêm, sắp xếp hoặc bỏ ảnh. Tối đa 5 ảnh, mỗi ảnh tối đa 2 MiB. API kiểm dữ liệu JPEG/PNG/WebP theo nội dung; không nhận SVG.
- Lưu tệp ở kho riêng, chỉ đọc qua API có phiên đăng nhập và quyền xem hàng. Ảnh nháp chỉ gắn được bởi chính tài khoản tải lên. Ghi SKU lỗi không để lại liên kết ảnh; ảnh nháp hoặc ảnh đã gỡ được worker dọn, có thử lại khi xóa kho thất bại.
- [Migration 016](../../../apps/server/migrations/016-product-images.ts) thêm bảng metadata. Khi rollback API/worker, giữ bảng nếu đã phát sinh ảnh. Quyền và vận hành S3 trong [tài liệu Swagger](../../swagger.md).
- Lint, typecheck, build và sinh client đạt. Unit 27/27, integration 116/116, UI 84/84, E2E 10/10. E2E kiểm file trên 256 KiB, đúng thứ tự sau lưu, đọc ảnh, bỏ ảnh đã lưu và gắn ảnh cho riêng một SKU biến thể. Không dùng dữ liệu thật.
- HH20 đã nghiệm thu; danh sách giữ 25/44. Hợp đồng bảng giá của HH21, quy đổi và chỉnh sửa hàng loạt chưa làm trong đợt này.
