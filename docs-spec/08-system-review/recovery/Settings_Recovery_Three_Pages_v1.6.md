# Kết quả phục hồi 3 trang Thiết lập — v1.6

**Consolidation Candidate, 06/12/2026; chưa Final Functional Baseline.**

## Nguồn và xác nhận

Chủ dự án đã đồng ý toàn bộ 186 đề xuất, giữ các ảnh và chức năng còn thiếu Pending. Đọc trực tiếp 3 TXT, lưu nguyên byte, kiểm số thứ tự liên tục và mã Pending. Không dùng bản tóm lược thay nguồn.

| Trang | Nguyên văn | Pending | Nguồn | Spec |
|---|---:|---:|---|---|
| Mua hàng | 35 | 7 | [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.6/mua-hang-source.txt) | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) |
| Đơn hàng | 85 | 9 | [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.6/don-hang-source.txt) | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) |
| Khách hàng | 66 | 5 | [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.6/khach-hang-source.txt) | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) |
| Tổng | 186 | 21 | | |

## Độ phủ hiện hành

- Trong 765 câu cần phục hồi: 431 nguyên văn, 90 tóm lược, 244 chưa có nội dung từng câu.
- Toàn Thiết lập: 621/955 chi tiết, 90 tóm lược, 244 thiếu từng câu; 334 thiếu nguyên văn. 8/13 trang có đặc tả. 39 màn có file spec Markdown (38 baseline giới hạn, RET-002 Draft).
- Còn Sổ quỹ 68, Giao hàng 52, Thông tin cửa hàng 64, Quản lý tiền tệ 60, Quản lý người dùng 90 (đã có tóm lược). Không cần duyệt lại.
- 21 mã Pending bổ sung giữ nguyên; chưa triage chi tiết từng mục, không đóng Pending cũ. G01–G10 giữ nguyên.
- Mã Đơn hàng SCR-SET-ORDER-001 giữ nguyên từ nguồn; mã Khách hàng SCR-SETTINGS-CUSTOMER-001 là mã quản lý tài liệu đề xuất (TXT không nêu).
- [Decision trace v1.6](../../09-archive/previous-versions/settings-decision-trace-v1.6.md) · [Pending register v1.6](../../09-archive/previous-versions/pending-settings-register-v1.6.md) · [Catalog v1.6](../../09-archive/previous-versions/System_Traceability_Catalog_v1.6.md).

Chưa kiểm thử ứng dụng hoặc đối chiếu AC/TC từng câu. Không sửa mã nguồn, không deploy, không ghi vào ổ D.

## Kiểm tra gói

- 346 file đầu vào; 360 file đầu ra; thêm 14, cập nhật 14, xóa 0.
- 2791 lượt liên kết Markdown tương đối, 0 đích thiếu; không kiểm URL ngoài hoặc anchor.
- Kiểm tra CRC gói xuất sau đóng gói.
