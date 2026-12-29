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
## Bổ sung chặng 175 — 28/12/2026

**DEC-175-001:** Theo kế hoạch 173–175, mở mối quan tâm Giảm giá hóa đơn và Nhân viên của Bán hàng; Lợi nhuận, Giá trị kho, Xuất nhập tồn và Xuất nhập tồn chi tiết của Hàng hóa. Chỉ Admin, cùng Report Viewer và snapshot xuất/in, Bảng/Hôm nay mặc định. Không mở kênh bán/chi nhánh hoặc nghiệp vụ ghi sổ mới.

**DEC-175-002:** BR-RSALES-006: giảm dòng và giảm toàn phiếu dựa snapshot bất biến lúc lập hóa đơn, không cộng lại phần giảm toàn phiếu đã phân bổ. Không suy diễn từ giá hiện tại hoặc bảng giá khác; thiếu bằng chứng thì N/A (mẫu số 0 cũng N/A). Nhân viên dùng cùng nguồn và nhóm ID của DEC-173-002. BR-RGOODS-009: doanh thu/giá vốn/lợi nhuận hàng hóa dựa cùng chứng từ và giá vốn lịch sử của Bán hàng; hàng hỏng không hoàn nhập giá vốn, Trả nhanh không tự gán người bán, đổi hàng không nhân đôi phần bù (ADR 0024). Thiếu nguồn giá vốn hiển thị N/A.

**DEC-175-003:** BR-RGOODS-010–012 và ADR 0010/0019: Giá trị kho tại thời điểm hết ngày/giờ đã chọn (nếu hôm nay thì không vượt thời điểm lập snapshot) lấy tồn và giá vốn sau biến động kho cuối cùng trước cutoff, theo version. Hàng ngừng kinh doanh và tồn âm vẫn tính; giá vốn chưa biết của tồn khác 0 làm giá trị N/A. Giá trị chính xác sáu chữ số, khớp tổng Dashboard (gồm hàng ngừng); không nhân hệ số đơn vị quy đổi. Xuất nhập tồn lấy dòng ledger: tồn đầu + tổng tăng − độ lớn tổng giảm = tồn cuối; chi tiết hiển thị chứng từ/loại, thứ tự ghi sổ và tồn trước/sau; không cộng lượng khác đơn vị, không suy diễn từ phiếu đặt/nháp/thu chi. Không sửa/mở dữ liệu lịch sử.

Các quyết định này chỉ mở phạm vi báo cáo đọc đã chốt, không thay đổi công thức ghi tiền/kho/nợ hoặc quyền. Không tự nghiệm thu; dùng dữ liệu mẫu, không deploy.

## Bổ sung chặng 179 — 29/12/2026

- **DEC-179-001:** Bộ kỳ chung báo cáo thêm Tuần này (thứ Hai đến Chủ nhật, giờ Việt Nam), giữ 7 ngày qua. AC-RBOOK-05, AC-RCUST-002, AC-RSUP-015. Không đổi công thức tiền, nợ, kho hay giá vốn của báo cáo đã nghiệm thu.
- **DEC-179-002:** Hoãn gộp hàng cùng loại và gộp theo nhóm hàng ở báo cáo Đặt hàng, chờ khách góp ý. Phần tương ứng AC-RBOOK-02, 17, 20–23, 28; giữ phần tiêu chí còn lại cần kiểm chứng.
- **DEC-179-004:** Hoãn ở báo cáo Đặt hàng, chờ khách góp ý: xem riêng phiếu hủy (AC-RBOOK-11) và mở một dòng để xem các phiếu bên trong (AC-RBOOK-30). Phiếu hủy vẫn không tính vào nhu cầu theo DEC-173-002.
- **DEC-179-005:** Không áp dụng vì phần mềm không có tình huống này: tổng quy đổi giữa các đơn vị (AC-RBOOK-18, theo DEC-173-002), một hàng thuộc nhiều nhóm (một phần AC-RBOOK-14), nhà cung cấp ngừng hoạt động (AC-RSUP-010, một phần AC-RSUP-022).
- **DEC-179-006:** Hoãn thử hủy ở hộp thoại in của máy (một phần AC/TC-REMP-24) tới khi có máy in thật. Phần chuẩn bị bản in rồi bỏ đã kiểm.
