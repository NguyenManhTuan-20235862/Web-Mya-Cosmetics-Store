# Mua hàng và kho

[Tiến độ Store](README.md) · [Thiết lập hàng hóa](goods-settings-checklist.md)

## Đã kiểm trên bản thử

- [x] [Nhà cung cấp](../archive/stages-35-63/stage-42-43-verification.md) · Danh sách, hồ sơ, lịch sử nhập và xuất tệp.
- [x] [Nhập hàng và trả hàng nhập](../archive/stages-35-63/stage-59-verification.md) · Phân biệt giá trống và giá 0, hoàn thành chỉ ghi tồn một lần, kiểm phiếu nguồn và chặn trả vượt.
- [x] [Kiểm kho](../archive/stages-35-63/stage-59-verification.md) · Quyền truy cập từ Thẻ kho, đếm lại khi tồn đổi, cân bằng và hủy nháp. [Hồi quy chặng 143](../archive/stages-123-143/stage-143-backend.md) kiểm số đếm trước khi xác nhận.
- [x] [Thiết lập Mua hàng](../archive/stages-64-122/stage-69-purchase-settings-verification.md) · Đã nghiệm thu phạm vi chặng 67–69.

## Còn mở

- [ ] FE-05 · Đối soát chi tiết và số dư khi có sổ công nợ nhà cung cấp.
- [ ] TEST-03 · Đối chiếu toàn bộ tiêu chí và các ca hoãn trước khi đóng cụm. Xem [kết luận chặng 59](../archive/stages-35-63/stage-59-verification.md).
- [ ] FE-04 · Kiểm quan hệ cha–con và thứ tự nhóm trên báo cáo có bộ lọc nhóm theo [TC-SGO-X10](goods-settings-checklist.md#L162).

## Chặng 149.2 · Công nợ NCC (local, chưa nghiệm thu)

- Theo xác nhận 23/12/2026, điều chỉnh giảm và chiết khấu không vượt nợ đang ghi sổ. Không tự ghi số dư đầu kỳ hay thay phiếu cũ; số âm là NCC nợ lại, không coi là nợ phải trả.
- Migration 067 giữ dữ liệu phiếu cũ; sổ hợp nhất biến động phiếu nhập, trả, thanh toán, điều chỉnh và chiết khấu. Số dư lịch sử tính trước lọc. Số mua dùng snapshot chứng từ đã hoàn thành, kỳ theo ngày hoàn thành giờ Việt Nam. Nợ ghi nhận và tổng mua được ghi rõ chưa đối soát nguồn thật.
- Admin bản thử cô lập: thanh toán dùng quỹ, một chứng từ và phiếu chi trong transaction; kiểm khóa, số dư, replay và audit. Không bật production. SUP-AC23–32, 39–41: kiểm API bằng supplier-debt.test.ts; UI chưa chạy Chromium riêng. DATA-01 và số dư thật còn mở.

## Chặng 149.3 · Thanh toán nhập bằng ngân hàng và NCC hoàn tiền (local, chưa nghiệm thu)

- BE-08/FE-06: quỹ ngân hàng đang hoạt động chỉ được chọn trên bản thử, khóa quỹ cùng transaction với nhập kho; chặn thiếu quỹ, không tự hoàn thành khi thanh toán lỗi. Giữ nguyên phạm vi quỹ tiền mặt ngoài bản thử.
- BE-09/FE-07: DEC-PND-002 giảm nợ theo giá trị trả; khi nợ âm, Admin ghi tay phiếu thu tham chiếu phiếu trả hoàn thành. Chặn thu vượt khoản NCC nợ lại hoặc vượt phần giá trị phiếu trả chưa nhận hoàn. Kết nối một phiếu thu, audit, replay; không tự gửi tiền hoặc thay phiếu nguồn.
- Bằng chứng: supplier-debt.test.ts (chưa trả, trả một phần, trả đủ rồi trả hàng; tiền ngân hàng và nợ khớp, retry, sai tham chiếu/vượt nợ, thiếu quỹ rollback); receipt-workspace-post.test.ts; purchase-return-post.test.ts; supplier-directory.spec.ts (Chromium mô phỏng API, bỏ qua không ghi tiền, xác nhận và tham chiếu hợp lệ). Còn đối soát số dư thật và hủy phiếu nguồn thuộc 151.4; không bật production.
