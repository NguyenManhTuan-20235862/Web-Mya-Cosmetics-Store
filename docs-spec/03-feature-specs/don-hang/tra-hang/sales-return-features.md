# Feature inventory — Trả hàng bán

| ID | Chức năng | SRET-D |
|---|---|---|
| FT-SRET-01 | Danh sách, phân trang, tổng và trạng thái | 01–03,08,11,18–21 |
| FT-SRET-02 | Đánh dấu sao và lựa chọn | 04–07 |
| FT-SRET-03 | Cấu hình cột và phạm vi | 09–10,12 |
| FT-SRET-04 | Bộ lọc và loại phiếu | 13–28 |
| FT-SRET-05 | Tìm kiếm nhanh/nâng cao | 29–32 |
| FT-SRET-06 | Thông tin inline, liên kết, ghi chú | 33–43 |
| FT-SRET-07 | Lịch sử thanh toán chỉ đọc | 44–45 |
| FT-SRET-08 | Nguồn hóa đơn, số lượng và giá trị trả | 46–53 |
| FT-SRET-09 | Nhập lại kho và giá vốn | 54–59 |
| FT-SRET-10 | Công nợ, hoàn tiền và Dashboard | 60–70 |
| FT-SRET-11 | Thao tác và quyền | 71–77 |

[Đặc tả RET-001](../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [Business Rules](../../../04-business-rules/sales-return-rules.md) · [AC/TC](../../../06-testing/don-hang/tra-hang/sales-return-ac-tc.md)

Không kích hoạt thao tác ghi nhận/hoàn tiền/nhập kho cho tới khi RET-002 và các cổng phụ thuộc tương ứng được nghiệm thu. Các feature ID là mã tài liệu, không phải API.

## RET-002 — bổ sung phạm vi (mã quản lý đề xuất)

| ID | Chức năng | Trạng thái |
|---|---|---|
| FT-SRET-12 | Modal chọn hóa đơn nguồn | Luồng xác nhận; điều kiện nguồn/UX chi tiết Pending |
| FT-SRET-13 | Workspace, nhập lượng hàng trả | Xác nhận luồng; kế thừa D46–53; chi tiết chỉnh sửa Pending |
| FT-SRET-14 | Hàng đổi F7, chênh lệch | UI xác nhận; hợp đồng ghi nhận Pending |
| FT-SRET-15 | Hoàn tất và in | Hủy in không hủy phiếu đã xác nhận; mẫu in/posting Pending |

[RET-002](../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md)
