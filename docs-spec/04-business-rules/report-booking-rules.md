# BR-RBOOK — Báo cáo đặt hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Tên | Quy tắc đã duyệt (trừ chi tiết ghi Pending) |
|---|---|---|
| BR-RBOOK-01 | Nguồn và tính duy nhất | Một order line ID đã lưu duy nhất; chưa lưu loại; draft lưu và completed hợp lệ đưa vào; không join invoice làm nhân bản. |
| BR-RBOOK-02 | Trạng thái | Dùng status canonical; mặc định loại canceled, khi chọn xem hủy tách khỏi tổng nhu cầu hợp lệ; quy tắc as-of Pending. |
| BR-RBOOK-03 | Hai thời gian | Ngày đặt và ngày dự kiến giao AND; Asia/Ho_Chi_Minh; tuần T2–CN; toàn thời gian giao gồm null; lọc khoảng loại null, cho tương lai. |
| BR-RBOOK-04 | Phạm vi dòng | Khách và nhân viên lọc cấp phiếu; SKU/nhóm lọc cấp dòng; nhóm cha gồm con; không kéo dòng không khớp; tập dữ liệu sau quyền. |
| BR-RBOOK-05 | Đơn vị | Không gộp theo SKU + đơn vị bán; gộp Product ID với đơn vị tương thích hoặc factor snapshot hợp lệ; không cộng đơn vị khác nhau; giá trị tiền vẫn cộng được. |
| BR-RBOOK-06 | Nhóm hàng | Chỉ một lần mỗi dòng trong tổng; không nhóm vào Chưa phân nhóm trừ khi không có nhóm; nhóm đại diện chưa có hợp đồng thì đánh dấu thiếu, không đoán. |
| BR-RBOOK-07 | Giá trị | V = Σ(qty đặt × đơn giá sau giảm dòng), VND; dùng snapshot phiếu, không trừ giảm toàn phiếu hoặc cọc, không lấy giá hiện tại; rounding theo nguồn, chi tiết chưa chốt. |
| BR-RBOOK-08 | Top10 | Sắp giảm theo số lượng, tie mã; chỉ xếp các đại lượng có cơ sở so sánh hợp lệ; mixed units giữ Pending, không giả quy đổi. |
| BR-RBOOK-09 | Tổng & drill-down | Tổng trên tất cả dòng hợp lệ trước phân trang/Top10; SL mặt hàng theo cách gộp; chi tiết truy vết ID, không lộ dữ liệu ngoài quyền. |
| BR-RBOOK-10 | Trung lập nghiệp vụ | Không ghi kho, giá vốn, giữ hàng, hóa đơn, công nợ, Sổ quỹ, doanh thu. Cọc do module nguồn xử lý, không coi giá trị đặt là thực thu. |
| BR-RBOOK-11 | Snapshot | Một query đã phân quyền làm nguồn chart/table/print/export; thay filter tạo snapshot mới; file cũ không đổi theo nguồn; không tạo chứng từ. |
| BR-RBOOK-12 | Quyền và dữ liệu thiếu | Deny by default, quyền view/print/export riêng, kiểm row/field ở server; không giả 0; export audit và chống trùng; kỹ thuật Pending. |

[report-booking-decisions-v1.0](../07-management/decisions/report-booking-decisions-v1.0.md) · [report-booking-integration-register](../07-management/integrations/report-booking-integration-register.md) · [BR-BOOK canonical](booking-rules.md)
