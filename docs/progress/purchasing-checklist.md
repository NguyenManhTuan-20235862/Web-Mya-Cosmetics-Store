# Mua hàng và kho

[Tiến độ Store](README.md) · [Thiết lập hàng hóa](goods-settings-checklist.md)

## Đã kiểm trên bản thử

- [x] [Nhà cung cấp](../archive/stages-35-63/stage-42-43-verification.md) · Danh sách, hồ sơ, lịch sử nhập và xuất tệp.
- [x] [Nhập hàng và trả hàng nhập](../archive/stages-35-63/stage-59-verification.md) · Phân biệt giá trống và giá 0, hoàn thành chỉ ghi tồn một lần, kiểm phiếu nguồn và chặn trả vượt.
- [x] [Kiểm kho](../archive/stages-35-63/stage-59-verification.md) · Quyền truy cập từ Thẻ kho, đếm lại khi tồn đổi, cân bằng và hủy nháp. [Hồi quy chặng 143](../archive/stages-123-143/stage-143-backend.md) kiểm số đếm trước khi xác nhận.
- [x] [Thiết lập Mua hàng](../archive/stages-64-122/stage-69-purchase-settings-verification.md) · Đã nghiệm thu phạm vi chặng 67–69.

### Chặng 149.4 · BE-08 / FE-06 — Import XLSX phiếu nhập

| Tiêu chí | Kết quả local | Bằng chứng |
|---|---|---|
| IMP2-D36–38 / AC-IMP2-25 | Đạt: tải mẫu Store, kiểm mã đơn vị chính xác, giữ số 0 đầu, giá trống khác 0, giảm giá và lỗi theo dòng; không áp một phần | [receipt-xlsx.spec.ts](../../tests/ui/receipt-xlsx.spec.ts), [receipt-draft-workspace.test.ts](../../tests/integration/receipt-draft-workspace.test.ts) |
| Nháp, trùng dòng hiện tại và an toàn | Đạt: xem trước, bỏ qua hoặc ghi đè; không cộng dòng, không tự tạo SKU, không ghi tồn cho đến khi hoàn thành theo luồng riêng | [receipt-workspace.spec.ts](../../tests/e2e/receipt-workspace.spec.ts) — ca `receipt XLSX previews all rows...` (không skip) |

Kiểm thử local: integration + OpenAPI 7/7, Chromium UI 6/6 gồm parser chung, E2E trực tiếp 1/1 trên DB thử riêng; lint thay đổi, typecheck và build đạt. Chưa xác minh CI trên GitHub, không đánh dấu nghiệm thu hoặc bật cờ production. Mẫu KiotViet và import NCC không thuộc phạm vi.

## Còn mở

- [ ] FE-05 · Đối soát chi tiết và số dư khi có sổ công nợ nhà cung cấp.
- [ ] TEST-03 · Đối chiếu toàn bộ tiêu chí và các ca hoãn trước khi đóng cụm. Xem [kết luận chặng 59](../archive/stages-35-63/stage-59-verification.md).
- [ ] FE-04 · Kiểm quan hệ cha–con và thứ tự nhóm trên báo cáo có bộ lọc nhóm theo [TC-SGO-X10](goods-settings-checklist.md#L162).
