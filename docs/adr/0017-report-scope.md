# ADR 0017 · Phạm vi 3 báo cáo ở go-live

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-22 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

DEC-SCOPE-001 bật 3 báo cáo nhóm B:

- Cuối ngày (REPORT-001);
- Bán hàng (REPORT-002);
- Hàng hóa (REPORT-004), chỉ mối quan tâm Bán hàng.

Còn phải chốt:

- mối quan tâm nào được bật trong từng báo cáo;
- doanh thu tính theo ngày nào: REPORT-002 mặc định theo ngày "thanh toán đủ điều kiện";
- ai được xem số liệu nhạy cảm.

## Quyết định

### 1. Mối quan tâm

| Báo cáo | Bật | Hoãn |
|---|---|---|
| Cuối ngày | Bán hàng, Hàng hóa, Thu chi | — |
| Bán hàng | Thời gian, Lợi nhuận (gộp), Trả hàng | Giảm giá HĐ, Nhân viên |
| Hàng hóa | Bán hàng | Lợi nhuận, Giá trị kho, Xuất nhập tồn, Xuất nhập tồn chi tiết |

- Hai mối quan tâm Hàng hóa và Thu chi của báo cáo Cuối ngày chưa có ảnh tham chiếu. Agent-fe tự thiết kế theo Report Viewer dùng chung (DEC-SET-001).
- Thu chi liệt kê phiếu thu/chi hợp lệ trong kỳ theo từng quỹ, có tổng thu, tổng chi và chênh lệch, để chốt tiền mặt cuối ca.
- Lợi nhuận gộp = doanh thu thuần − giá vốn ròng. Giá vốn ròng dùng giá vốn lịch sử của lần xuất (`unit_cost` trên biến động kho, ADR 0010). Đây không phải lợi nhuận ròng.

### 2. Cơ sở ngày

- Doanh thu ghi theo **ngày bán**: ngày hóa đơn được ghi nhận và ngày ghi nhận phiếu trả hàng, theo giờ Việt Nam. Hóa đơn còn nợ hoặc chờ COD cũng được tính.
- Báo cáo có thêm hai cột **Đã thu** và **Còn phải thu**, lấy theo phân bổ thanh toán tới thời điểm lập báo cáo.
- Lựa chọn "Thanh toán đủ điều kiện" của REPORT-002 bị ẩn.
- Phí giao hàng thu khách không tính vào doanh thu (DEC-PAY-004).
- Hóa đơn đã hủy không tính.

### 3. Quyền

- **Cuối ngày:** Staff được cấp quyền xem. Mặc định Staff chỉ thấy giao dịch do mình tạo (DEC-RBAC-004); Admin có thể cấp quyền xem tất cả.
- **Bán hàng và Hàng hóa:** chỉ Admin.
- **Giá vốn và lợi nhuận:** chỉ Admin, ở mọi nơi.
- Xuất PDF, Excel và in theo đúng quyền xem. Backend lọc dữ liệu từ truy vấn tới dòng tổng và file xuất. Mỗi lần xuất được ghi audit (DEC-OUT-003).

## Hệ quả

- Mọi mối quan tâm bị hoãn không xuất hiện trong dropdown và không có API.
- Report Viewer dùng chung (BE-22/FE-19) phục vụ đủ 3 báo cáo. Xuất Excel theo DEC-OUT-003/004.
