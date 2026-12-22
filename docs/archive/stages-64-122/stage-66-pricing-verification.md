# Chặng 66 · Kiểm Thiết lập giá

**Chủ shop đã nghiệm thu chặng 64–66 ngày 18/12/2026.** [PR #11](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/11) đã merge vào `main` tại `1e8f783`. Chưa deploy.

- **40 unit, 14 integration, 12 UI và 1 E2E**. E2E chạy Chromium, NestJS và PostgreSQL riêng: tạo bảng, thêm từng SKU/đơn vị từ giá chung, chỉnh giá riêng về 0; giá chung vẫn giữ nguyên.
- Integration xác nhận Staff dù có quyền giá trong Hàng hóa vẫn không vào API quản trị; lệnh ghi sai Origin bị từ chối. Bảng chưa áp dụng, thiếu giá nguồn, giá âm, dữ liệu cũ và hai yêu cầu thêm trùng không ghi sai. Nhật ký chứa giá trước/sau; giá 0 là thành viên, khác ô trống.
- Với nguồn Store dành cho web, sửa bảng phụ giữ giá chung 15.000₫ và tồn khả dụng. Sửa giá chung qua API Hàng hóa đưa nguồn đọc lên 17.000₫, giá phụ vẫn là 0. Luồng mới chỉ ghi bảng phụ và audit, không phát sinh chứng từ. Chưa kết nối website Origin thật, không kiểm hay thay đổi đồng bộ production.
- **BE-12 và FE-09 vẫn đang làm.** Công thức, thêm hàng loạt nhiều trang và gỡ thành viên còn mở. Theo D54, chưa mở sửa/xóa/sao chép/chuyển trạng thái bảng; chưa áp dụng tại quầy.

## Hồi quy sau review PR #11

- [CI trên commit 1ce1108](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50234529629) đạt lint, kiểm tra kiểu, build, unit, tích hợp, 141 UI và hai bản dựng Docker. E2E chung đạt 17, bỏ qua 16. Hai ca riêng cho bảng giá và phân quyền Staff đều đạt.

- Mở hai đơn vị của cùng SKU. Nhập nháp 17.500đ cho Hộp, lưu Chai về 0đ. Khi tải lại gặp 503, giá nháp của Hộp vẫn còn cả trước và sau khi thử lại.
- Lần lưu tiếp theo bị từ chối với 409. Thông báo thành công cũ biến mất. Nếu tải lại giá tiếp tục gặp 503, cả hai giá đang nhập đều được giữ lại.
- Hoàn thành phiếu nhập 3 chai với giá vốn 9.000đ mỗi chai trước khi sửa giá. Sau khi sửa giá riêng rồi giá chung, so sánh phiếu, dòng phiếu, số dư và thẻ kho với dữ liệu trước khi sửa. Tất cả giữ nguyên.

## Chạy lại

- `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:unit`.
- `pnpm test:integration price-list-workspace product-edit booking-demand` với `TEST_DATABASE_URL` trỏ PostgreSQL thử trên loopback.
- `pnpm test:ui 'price-list-workspace|product-price-book|goods-settings'`.
- E2E thật: chạy migration trên DB trống `mya_pricing_test` ở loopback, khởi động Store local với `DATABASE_URL` trỏ DB đó; đặt cùng URL cho `MYA_PRICING_E2E_DB` rồi chạy `pnpm test:e2e price-list-workspace.spec.ts`. CI chạy ca này ở bước riêng sau khi tạo DB trống và chạy migration. Nếu thiếu cấu hình hoặc hai URL không trùng nhau, bước kiểm thử thất bại.
