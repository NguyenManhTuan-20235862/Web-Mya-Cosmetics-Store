# Chặng 19 · Xuất Thẻ kho HH34 · 16/12/2026

**Chủ shop đã nghiệm thu HH34 trên bản local ngày 16/12/2026. Chưa deploy.**

- Từ tab chi tiết hoặc nút Xem thẻ kho của một SKU, chọn Xuất file rồi Excel/CSV. Cả hai dùng cùng truy vấn với Thẻ kho: một SKU, tối đa 100 giao dịch nhập mới nhất, đúng thứ tự, không lấy SKU cùng nhóm. Không thêm bộ lọc thời gian vì Thẻ kho hiện chưa có bộ lọc này.
- Giữ kiểm quyền xem Thẻ kho, SKU ngừng và chứng từ. Mã phiếu và nhà cung cấp để trống khi không có quyền xem phiếu đó; không xuất giá. Tệp rỗng bị từ chối. Ghi audit người xuất, SKU, định dạng và số dòng, không lưu nội dung tệp. Không thay đổi tồn kho.
- Common Export giữ CSV UTF-8 BOM, định dạng thời gian Việt Nam, số lượng dạng số, tiêu đề cố định trong XLSX, và bảo vệ ô văn bản dễ bị hiểu là công thức. Phần mở chứng từ và PDF giữ nguyên.
- Đã sinh lại client OpenAPI; ESLint, kiểm kiểu, build và kiểm diff đạt. Vitest **29 unit + 127 tích hợp** trên PostgreSQL thử với collation ICU; Playwright **25 ca giao diện** và **1 E2E HH34** đạt. Tệp CSV tải từ UI khớp phiếu thử; mở lại XLSX xác nhận sheet Thẻ kho, hàng tiêu đề cố định, ô ngày và số lượng đúng kiểu.
- API-02, BE-11 và FE-10 vẫn đang làm: chưa có xuất kho đa nguồn hoặc giá vốn trong Thẻ kho. Không có migration mới. Store local và Docker không bật lại.