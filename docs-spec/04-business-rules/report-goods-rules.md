# Business Rules — Báo cáo hàng hóa

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


## BR-RGOODS-001 — Cơ sở ngày

Bán hàng theo ngày giao dịch bán/trả hợp lệ; thực thu Dashboard/BR-REV và REPORT-002 khác basis. Ngày Việt Nam, tuần thứ Hai–Chủ nhật. Không dùng ngày thanh toán thay cho ngày bán; mapping sự kiện và cutoff còn Pending.

## BR-RGOODS-002 — Tập dữ liệu

Phiếu đặt hàng, phiếu chưa đủ điều kiện, đã vô hiệu không tính; đọc sự kiện bán/trả từ nguồn canonical, không nhân theo payment, vận đơn hoặc nhóm hàng. Không tự mở RET-002 hay các posting chưa chốt.

## BR-RGOODS-003 — Doanh thu dòng

Dòng bán = giá trị lịch sử sau giảm dòng trừ phần giảm toàn hóa đơn phân bổ theo tỷ trọng giá trị sau giảm dòng. Tổng phân bổ bằng tổng giảm toàn phiếu. Rounding/zero denominator và snapshot thiếu giữ Pending; không trừ lần hai.

## BR-RGOODS-004 — Giá trị trả

Giá trị hàng trả lấy snapshot nghiệp vụ hợp lệ sau giảm giá phiếu trả; SL trả là lượng dương; hiển thị tiền trả âm. Không đồng nhất tiền thực hoàn, phí hoặc cấn nợ; không tính ship thu hộ. Hàng đổi tách bán thay thế và trả, không ghi trùng.

## BR-RGOODS-005 — Doanh thu và số lượng ròng

DT thuần = doanh thu bán + giá trị trả hiển thị âm; SL ròng = SL bán − SL trả. Chấp nhận âm do trả khác kỳ. Không mặc định giá trị thiếu bằng 0.

## BR-RGOODS-006 — Gộp SKU/Product

Không gộp theo tên; SKU/đơn vị bán riêng. Gộp Product ID, factor lịch sử, chỉ cộng lượng tương thích; giá trị tiền không đổi. Không xếp chung đơn vị không có cơ sở so sánh; cách xếp hạng tổng hợp còn Pending.

## BR-RGOODS-007 — Gộp nhóm

Lọc nhiều nhóm OR, nhóm cha gồm con, kết hợp các điều kiện AND. Một dòng chỉ tính một lần, nhóm trống vào Chưa phân nhóm; chọn nhóm đại diện đa nhóm và lịch sử phân loại Pending.

## BR-RGOODS-008 — Top10 và bảng

Hai chart riêng sắp xếp giảm dần, tie mã/ID ổn định, tối đa 10; bảng toàn tập sắp xếp DT thuần giảm dần. Tổng tính trên toàn bộ tập lọc, không phụ thuộc page hay Top10. Tổng số lượng không gộp sai đơn vị.

## BR-RGOODS-009 — Lợi nhuận

Giá vốn ròng = giá vốn xuất bán lịch sử − giá vốn hoàn nhập đủ điều kiện; LN gộp = DT thuần giao dịch − giá vốn ròng; tỷ suất chỉ khi DT thuần dương và đủ dữ liệu. Match cùng tập dòng; mốc bán khác mốc xuất và cost thiếu/âm là gate. Không lấy giá vốn hiện tại hoặc tiền chi.

## BR-RGOODS-010 — Giá trị kho

As-of tồn thực tế vật lý × giá vốn hợp lệ as-of, theo phương pháp kho hiện hành; còn tồn của hàng inactive tính vào. Không nhân tồn theo các đơn vị quy đổi. Tồn âm/thiếu cost/giá trị tổng thiếu giữ cảnh báo, chưa chốt chính sách định giá.

## BR-RGOODS-011 — Xuất nhập tồn

Tồn đầu ngay trước kỳ, nhập = tổng tăng hợp lệ, xuất = độ lớn tổng giảm hợp lệ, cuối = đầu + nhập − xuất. Nguồn Inventory Ledger; không tính lại từ trạng thái chứng từ hiện tại. Không có biến động từ đặt hàng, phiếu tạm hay thanh toán; kiểm kho chỉ delta.

## BR-RGOODS-012 — Chi tiết kho

Thứ tự sự kiện thời gian ổn định theo ledger; mã nguồn, tăng/giảm, tồn sau; đảo/hủy chỉ đọc bút toán hợp lệ, không xóa lịch sử; đối soát tổng hợp, thẻ kho cùng kỳ. Quy tắc DEL hiện hành: xuất khi Đã lấy hàng, hoàn khi thực nhận đủ điều kiện; không trừ thêm ở giao thành công.

## BR-RGOODS-013 — Xuất và quyền

Snapshot chung cho viewer/in/export; PDF/Excel, Excel ô số; export chỉ Report mode, audit dữ liệu nhạy cảm, quyền xem/xuất/in và field-level backend. Không rò thông tin qua tooltip, export, tổng hoặc drilldown; request export lặp được chống trùng; mẫu file/ma trận quyền Pending.

## BR-RGOODS-014 — Chỉ đọc

Không phát sinh chứng từ, thay tồn, giá vốn, công nợ, cash hoặc sửa nguồn. Giữ các gate kỹ thuật hiện có; lỗi, không quyền, rỗng, đang tải và N/A phân biệt rõ.

Nguồn canonical: [revenue-rules](revenue-rules.md), [inventory-rules](inventory-rules.md), [delivery-rules](delivery-rules.md), [sales-return-rules](sales-return-rules.md), [report-sales-rules](report-sales-rules.md), [report-booking-rules](report-booking-rules.md). Không thay đổi các hợp đồng nguồn.
