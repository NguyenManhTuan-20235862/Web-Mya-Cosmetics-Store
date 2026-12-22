# Chặng 41 · Giao diện Nhà cung cấp · 17/12/2026

## Đã triển khai trên bản local

- **Mua hàng → Nhà cung cấp** tại `/purchase/suppliers`; giữ mục Nhập hàng hiện có. Chưa bật Trả hàng nhập vì màn nghiệp vụ chưa có. Menu desktop/mobile theo quyền và hỗ trợ bàn phím.
- Danh sách nối API Chặng 40, mặc định 20 dòng (10/20/50/100), tìm nhanh theo mã/tên; Admin tìm thêm điện thoại và ghi chú (tìm nâng cao). Lọc một nhóm; tạo nhóm phẳng từ bộ lọc hoặc ngay trong form, không mất dữ liệu đang nhập. Mở một hồ sơ inline; có trạng thái tải, rỗng, lỗi và thử lại.
- Form dùng chung tạo/sửa: chỉ tên bắt buộc; mã hệ thống chỉ đọc. Lưu dạng chuỗi cho điện thoại, mã số thuế và CCCD/CMND. Link hóa đơn đưa focus tới nhóm trường tương ứng. Chặn gửi lặp, giữ giá trị khi lỗi; mất phản hồi thì thử lại đúng nội dung và mã yêu cầu ban đầu. Sửa gửi các trường thay đổi cùng phiên bản lúc mở. Không ghi đè dữ liệu thay đổi bởi phiên khác. Xác nhận trước khi bỏ bản nháp.
- Staff có `supplier.view` chỉ xem hồ sơ cơ bản; không hiện điện thoại, ghi chú, thông tin định danh hay nút tạo/sửa. Không có quyền thì không vào được màn. API vẫn kiểm quyền độc lập.
- Tab lịch sử và công nợ chỉ báo chưa kết nối, không hiển thị số liệu giả hay nút giao dịch. Không có dữ liệu phân cấp Tỉnh/Thành và Phường/Xã nên chỉ dùng trường địa chỉ đã có trong API. Chưa nối phiếu nhập (Chặng 42), cấu hình cột/xuất file (Chặng 43), import, xóa hay đổi trạng thái.

## Kiểm thử

- [8 ca giao diện Nhà cung cấp](../../../tests/ui/supplier-directory.spec.ts) trong 30/30 ca hồi quy giao diện trên Chromium; kiểm bố cục 390/768/1440 px, quyền, chi tiết, form, giữ nháp, nhóm, lỗi và retry.
- [1 ca trình duyệt nối API thật](../../../tests/e2e/supplier-directory.spec.ts), với DB PostgreSQL thử riêng: tạo/sửa từ trình duyệt, đối chiếu mã sinh tự động, UUID, phiên bản và số 0 đầu.
- 35/35 ca tích hợp HTTP/PostgreSQL qua 5 bộ: supplier-directory, account-permissions, rbac, catalog-settings-http, receipt-history-http.
- TypeScript, ESLint theo phạm vi, git diff --check và build production cục bộ đạt; Vite còn cảnh báo dung lượng bundle chính.
- Không chạy migration trên dữ liệu thật, không deploy và chưa ghi nhận nghiệm thu chủ shop.
