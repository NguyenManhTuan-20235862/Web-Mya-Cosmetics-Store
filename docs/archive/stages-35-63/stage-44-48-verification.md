# Nhập hàng · Kiểm chứng Chặng 44–48 · 17/12/2026

## Kết quả triển khai local

- **44 — Danh sách thật:** tìm nhanh theo mã, tìm nâng cao theo SKU/NCC/ghi chú, lọc ngày ghi nhận giờ VN, trạng thái, người tạo/người nhập và sao. Phân trang 10/20/50/100, chi tiết mở một phiếu, giữ snapshot. Chỉ tổng hợp giá trị phiếu hoàn thành phù hợp lọc khi đủ dữ liệu; không dùng số này làm số dư NCC.
- **45 — Lập phiếu riêng:** tìm SKU/tên/barcode bằng F3, chọn ĐVT, tạo NCC/SKU tại chỗ. Nháp cho thiếu NCC/giá, phân biệt null với 0; mở lại/sửa theo phiên bản, hủy có lý do, bản sao không chép giá/giảm/tiền. Phiếu hoàn thành chỉ sửa ghi chú theo quyền và audit, không sửa snapshot/PDF. Đường dẫn cũ giữ cho hồi quy local; không hiển thị luồng lập nhanh trong bản build production.
- **46 — Tính tiền và ghi kho:** số chính xác, giảm giá dòng/phiếu, half-up và phân dư theo ADR. Quy đổi nhiều ĐVT cùng SKU về tồn cơ bản; giữ nguồn dòng, giá vốn, giá nhập cuối và snapshot. Dùng ngày ghi sổ thực tế, không hồi tố; không tự đổi giá bán.
- **47 — Công nợ và tiền mặt:** phiếu mới ghi tồn/thẻ kho, giá vốn, công nợ và phiếu chi tiền mặt cùng giao dịch; Admin chọn quỹ đủ số dư nếu có trả, 0 không sinh phiếu chi. Giữ mã yêu cầu để kiểm tra lại lần ghi chưa rõ kết quả, không ghi trùng. Không mở chuyển khoản vì chưa có tài khoản ngân hàng thật của luồng này; không tổng hợp hoặc suy ra nợ lịch sử. Màn Sổ quỹ độc lập không được nâng cấp trong chặng này.
- **48 — Công cụ:** sao và cấu hình cột theo tài khoản, giữ lựa chọn qua trang, xóa lựa chọn khi đổi tìm/lọc. Admin xuất tập chọn hoặc cả tập lọc ra Excel/CSV an toàn. Dùng lại PDF hiện có. Chưa bật nhập XLSX khi chưa chốt mẫu và mã đơn vị hàng để tránh nhầm SKU/ĐVT. Trả hàng nhập vẫn tách riêng.

## Kiểm thử

- Chạy trên PostgreSQL cô lập và Chromium cục bộ. Ca end-to-end đi qua tạo phiếu trống giá (chưa biến động tồn), mở lại và nhập giá 0, hoàn thành, gửi lại cùng yêu cầu, đối chiếu duy nhất một dòng cộng tồn, đánh dấu sao và tải CSV thật.
- Kết quả hồi quy: 30/30 ca UI, 43/43 ca tích hợp/đơn vị; 1/1 E2E Nhập hàng mới và 2/2 E2E Nhà cung cấp/luồng nhập cũ. TypeScript, scoped ESLint, diff check và build production cục bộ đạt.
- Kiểm tích hợp cả tiền mặt và trường hợp hoàn tác: không để lại tồn, giá vốn, khoản nợ, phiếu chi hay PDF khi ghi lỗi. Kiểm phân quyền, xung đột sửa nháp, ngày lọc giờ Việt Nam, số 0 và dấu tiếng Việt trong file.
- Không chạy migration 026–028 trên dữ liệu thật, không deploy và chưa ghi nhận nghiệm thu chủ shop.
