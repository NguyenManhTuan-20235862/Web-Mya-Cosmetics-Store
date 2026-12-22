# Chặng 6 · Mã hàng và số phiếu nhập · 16/12/2026

**DB-14 và HH22 đạt kiểm tra cục bộ và đã được chủ shop nghiệm thu ngày 16/12/2026. Chưa deploy.**

- [Migration 015](../../../apps/server/migrations/015-document-counters.ts) tạo bộ đếm riêng cho 13 tiền tố. Đợt này chỉ nối mã SP cho SKU và PN cho phiếu nhập. Không đổi mã cũ. [Ca kiểm bộ đếm](../../../tests/integration/document-counters.test.ts) kiểm ghi đồng thời, mã đã dùng, mốc lịch sử và hoàn tác.
- Tạo hàng đơn, biến thể, thêm SKU cùng loại và sao chép cho phép để trống mã. Luồng sửa không cho xóa mã hiện có. Trang xem thử hiển thị nhà cung cấp mẫu, không đổi quyền của Store thật.
- Lint, typecheck và build web đạt; unit 25/25. Lượt integration Chặng 6 đã đạt 110/110 trước khi sửa giao diện; không thay backend trong lượt sửa này.
- UI 84/84; chạy riêng 7/7 sau khi bổ sung kiểm tra mã trống cho biến thể, sao chép và thêm SKU cùng loại. E2E 9/9 trên DB và bucket thử riêng: tạo hàng không nhập mã, tìm lại mã SP đã lưu và lập phiếu nhập lấy số PN.
- Còn đối soát số cuối KiotViet và staging trước cutover. Chưa chạy migration trên dữ liệu thật, chưa deploy.
