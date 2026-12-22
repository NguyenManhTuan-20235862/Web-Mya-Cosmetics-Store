# Chặng 38 · Giá vốn, Tồn kho và Thiết lập khác · 17/12/2026

**Đã kiểm 20/21 tiêu chí SGO067–087 cục bộ. SGO082 còn mở.** Không phải nghiệm thu, kiểm staging hay phê duyệt phát hành.

- **SGO067–071:** Thiết lập Hàng hóa hiển thị bình quân gia quyền di động dưới dạng chỉ đọc. Không có giá vốn cố định, công tắc, sửa giá vốn lịch sử hay thao tác tính lại trong trang. Nghiệp vụ kho tiếp tục dùng ADR 0010. Ca số học kiểm giá vốn 110.000 sau nhập 10×100.000 + 5×130.000, và hai trường hợp nhập bù tồn âm.
- **SGO072–075, 085:** Chính sách xuất kho chỉ đọc. Test PostgreSQL kiểm khóa số dư và chặn vượt tồn bằng STOCK_INSUFFICIENT, cả hai giao dịch tranh số hàng cuối; một giao dịch thành công, giao dịch bị từ chối không ghi dở. Ca Phiếu đặt kiểm không giữ hàng, không ghi tồn. Lô/HSD không có công tắc. Phạm vi kiểm là lõi kho và luồng bán tiền mặt thử; POS production/giao hàng/Origin chưa được bật hay xác minh ở lượt này.
- **SGO076–081, 086–087:** Không đưa bảo hành, bảo trì, sửa chữa, sản xuất, nguyên liệu, định mức sản xuất, phân quyền theo nhóm, đa chi nhánh/đa kho hoặc các công tắc ngoài phạm vi vào Thiết lập Hàng hóa.
- **SGO083–084:** Liên kết từ Thiết lập Hàng hóa tới mục Thời gian giao dịch ở Thiết lập Đơn hàng. Chính sách hiển thị tại một nơi, chỉ đọc theo ADR 0018: không lùi ngày chứng từ kho/tiền; ngày hóa đơn NCC chỉ để tham chiếu.
- **SGO082 còn mở:** Ca RBAC và migration xác nhận backend đọc quyền theo tài khoản và hành động, kiểm lại ngay trong cùng phiên. Quản lý người dùng chưa có màn thật/API quản trị quyền; phần Nhân viên hiện là preview. Không thêm luồng ghi phân quyền hay chỉnh quyền tài khoản người dùng trong lượt này.

## Kết quả kiểm thử

- **16/16 Chromium**, gồm [ca chính sách](../../../tests/ui/goods-settings.spec.ts#L156), Staff bị chặn truy cập Thiết lập Đơn hàng, Admin thấy thông tin chỉ đọc, không có yêu cầu ghi. Giao diện dùng API mô phỏng.
- **38/38 Vitest (7 bộ)**: stock-cost và các ca PostgreSQL 18/ICU tách riêng cho ghi kho, phiếu nhập, POS thử, nhu cầu phiếu đặt, RBAC và migration quyền. Máy chủ DB thử đã dừng.
- TypeScript web, ESLint tệp liên quan, git diff --check và Vite build cục bộ đạt. Vite còn cảnh báo kích thước bundle. Không đổi logic backend, migration, dữ liệu thật hay phát hành.
