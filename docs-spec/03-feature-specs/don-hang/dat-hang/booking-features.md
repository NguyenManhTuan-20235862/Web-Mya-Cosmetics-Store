# Feature Đặt hàng — BOOK-001

| Feature ID | Chức năng | Quyết định |
|---|---|---|
| FT-BOOK-01 | Danh sách, phân trang, empty state | BOOK-D01–03,08 |
| FT-BOOK-02 | Đánh dấu sao, chọn nhiều | BOOK-D04–07 |
| FT-BOOK-03 | Cấu hình cột | BOOK-D09–11,25 |
| FT-BOOK-04 | Bộ lọc | BOOK-D12–21 |
| FT-BOOK-05 | Tìm kiếm | BOOK-D22–24 |
| FT-BOOK-06 | Thông tin inline | BOOK-D26–37 |
| FT-BOOK-07 | Lịch sử thanh toán | BOOK-D38–39,49–52 |
| FT-BOOK-08 | Đặt hàng trung lập tồn kho | BOOK-D40–48 |
| FT-BOOK-09 | Thao tác và quyền | BOOK-D53–63 |

Nguồn: [Đặc tả](../../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md). Các FT chỉ có baseline giới hạn, không bật thao tác chưa chốt. Dùng chung FT-COMMON-001/002/003.

## Bổ sung BOOK-002/003

| ID | Tính năng | Quyết định |
|---|---|---|
| FT-BOOK-10 | Workspace tạo và tab độc lập | BOOK-D64–77 |
| FT-BOOK-11 | Lưu phiếu và không ghi kho | BOOK-D78–81 |
| FT-BOOK-12 | Trả trước, tiền thừa, phiếu thu | BOOK-D82–92 |
| FT-BOOK-13 | Mở và chỉnh sửa đơn đã lưu | BOOK-D93–100 |
| FT-BOOK-14 | Tạo hóa đơn liên kết, bảo toàn cọc | BOOK-D101–110 |
| FT-BOOK-15 | Ghi nhận nhất quán, in và phân quyền | BOOK-D111–115 |

**Chặng 176:** DEC-176-001/003–006 mở các thao tác phiếu đặt đã chốt (tách dòng, bảng giá/ngày giao/ngày đặt, gộp, giao thiếu/kết thúc/hoàn cọc thật) theo ADR 0025; không mở Origin merge hoặc tự cấp quyền.
