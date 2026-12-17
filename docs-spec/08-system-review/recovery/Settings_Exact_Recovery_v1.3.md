# Báo cáo phục hồi quyết định Thiết lập v1.3

**CONSOLIDATION CANDIDATE — chưa phải Final Functional Baseline.**

## Kết quả hai việc được yêu cầu

1. Trích xuất nguyên văn: 245/765 câu (3 trang); 90 câu bổ sung dưới dạng tóm lược theo số thứ tự; 430 câu thuộc 7 trang chưa có văn bản từng câu trong ngữ cảnh truy xuất được. Tất cả 765 đã được chủ dự án duyệt, không yêu cầu duyệt lại.
2. Đặc tả: thêm 3 đặc tả nguyên văn Markdown/HTML, 1 cặp tài liệu tóm lược Markdown/HTML; 7 trang còn lại giữ nguyên bản phục hồi v1.2. Không đánh dấu hoàn thành 11/11 đặc tả chi tiết.

| Trang | Đã duyệt | Nguyên văn | Tóm lược từng câu | Chưa có văn bản từng câu | Tài liệu hiện hành |
|---|---:|---:|---:|---:|---|
| Mua hàng | 35 | 0 | 0 | 35 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/mua-hang.md) |
| Đơn hàng | 85 | 0 | 0 | 85 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/don-hang.md) |
| Khách hàng | 66 | 0 | 0 | 66 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/khach-hang.md) |
| Sổ quỹ | 68 | 0 | 0 | 68 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/so-quy.md) |
| Giao hàng | 52 | 0 | 0 | 52 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/giao-hang.md) |
| Thông tin cửa hàng | 64 | 0 | 0 | 64 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/thong-tin-cua-hang.md) |
| Quản lý tiền tệ | 60 | 0 | 0 | 60 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-tien-te.md) |
| Quản lý người dùng | 90 | 0 | 90 | 0 | [Mở tài liệu](../../01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung-numbered-summary-v1.3.md) |
| Bảo mật | 70 | 70 | 0 | 0 | [Mở tài liệu](../../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| Khóa sổ | 70 | 70 | 0 | 0 | [Mở tài liệu](../../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| Lịch sử thao tác | 105 | 105 | 0 | 0 | [Mở tài liệu](../../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| **Tổng** | **765** | **245** | **90** | **430** | |

## Giới hạn

- Bản đầu vào v1.2 có 326 mục, CRC hợp lệ. Giữ nguyên tất cả đường dẫn file đầu vào, bảo toàn bản tham chiếu lịch sử.
- Đã thử truy xuất nội dung cũ nhưng kết quả trả về chỉ là các tóm lược, không đủ cho 7 trang. Không tự sinh 430 câu còn thiếu. 90 câu tóm lược vẫn cần nguyên văn; tổng thiếu nguyên văn là 520.
- Giữ Pending theo nguồn, không mở rộng phạm vi. Ảnh popup 2FA bổ sung là bằng chứng tham chiếu, chưa xác nhận UI Mya.
- Không chỉnh sửa code, dữ liệu thật, ổ D, hoặc thực hiện bước 3–6 của kế hoạch rà soát; chỉ thêm liên kết tối thiểu đến tài liệu mới.
- Không xác nhận đủ toàn bộ nội dung session hoặc production-ready.

## Kiểm tra gói

- Số file gói v1.3: 336; thêm 10, xóa 0.
- Kiểm tra 1673 liên kết Markdown tương đối theo đường dẫn, phát hiện 0 đích không tìm thấy; không kiểm tra anchor hoặc URL ngoài.
- Kiểm tra số câu tuần tự: 70 + 70 + 105 nguyên văn; 90 tóm lược.
- ZIP được kiểm tra CRC sau khi đóng gói.
