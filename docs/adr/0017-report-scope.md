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

## Bổ sung chặng 173 — 28/12/2026

**DEC-173-001:** mở Đặt hàng (Hàng hóa), Khách hàng (Bán hàng, Lợi nhuận, Công nợ, Hàng bán theo khách), Nhà cung cấp (Nhập hàng, Công nợ, Hàng nhập theo NCC), Nhân viên (Bán hàng, Lợi nhuận, Hàng bán theo người bán) chỉ Admin. Dùng Report Viewer hiện có: mặc định Bảng/Hôm nay, Top 10, Excel/CSV/PDF/in cùng snapshot, ngày nghiệp vụ theo giờ Việt Nam. Không kênh bán, chi nhánh. Không mở đổi hàng hoặc các mode khác trước chặng tương ứng.

**DEC-173-002:** giá trị đặt = tổng dòng trước giảm toàn phiếu và không trừ cọc; một dòng phiếu đã lưu kể cả đã lập hóa đơn, không tính phiếu hủy; lọc kỳ đặt và dự kiến giao theo AND. Tính doanh thu thuần theo ngày bán/trả trên cùng nguồn báo cáo Bán hàng; khách lẻ một nhóm, seller ID gốc khi trả. Giá vốn lịch sử, thiếu ghi rõ thiếu giá vốn (N/A). Công nợ từ ledger canonical, đầu trước kỳ, tăng/giảm signed trong kỳ, cuối = đầu + tăng − giảm. Nhập hàng dựa trên phiếu hoàn thành và trả hàng hoàn thành, bất biến theo thanh toán NCC. Hàng theo khách/người bán/NCC phân biệt ID × SKU × đơn vị bán; không cộng đơn vị khác nhau. Không sửa công thức nguồn, chỉ báo cáo đọc. Các chi tiết thiếu ảnh theo viewer chung; phần nghiệp vụ khác chưa có quyết định giữ ẩn.
