# Feature index — Hóa đơn

| ID | Chức năng | INV-D liên quan |
|---|---|---|
| FT-INV-001 | Danh sách, phân trang, sao | 02–08 |
| FT-INV-002 | Cấu hình cột | 09,39–42 |
| FT-INV-003 | Bộ lọc chung | 12–19,21–29 |
| FT-INV-004 | Cây trạng thái giao hàng | 20,30–33 |
| FT-INV-005 | Tìm kiếm | 34–38 |
| FT-INV-006 | Xuất và hàng tổng | 06–07,43 |
| FT-INV-007 | Chi tiết và hai tab | 44–53 |
| FT-INV-008 | Thao tác hóa đơn | 54–60 |
| FT-INV-009 | Phạm vi, quyền và điều khiển hoãn | 01,10–11,47 |

Nguồn chuẩn: [SCR-ORD-INV-001](../../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
