# Luồng Sổ quỹ

| ID | Luồng thành công | Ngoại lệ / gate |
|---|---|---|
| UF-CASH-01 | Mở tiền mặt/tháng này → tải KPI theo quỹ/kỳ và list theo filter → mở inline | Lỗi dữ liệu không thay bằng 0; KPI và list khác phạm vi |
| UF-CASH-02 | +Thu/Chi → quỹ → loại → người → tiền → xác nhận thực tế → lưu → cập nhật | Thiếu field, sai quyền, sai nguồn, chi thiếu tiền: chặn; giữ form |
| UF-CASH-03 | Form cha → đối tượng Khác → Tạo mới → lưu đối tượng → chọn → tiếp tục | Bỏ qua popup không tạo đối tượng; không tự tạo voucher |
| UF-CASH-04 | Từ nghiệp vụ nguồn → xác thực sự kiện tiền → kiểm tra cap → posting + liên kết → phản hồi | Retry trả kết quả cũ; nếu lỗi một thành phần rollback cả event |
| UF-CASH-05 | Chọn công nợ → nhập thực thu/chi → FIFO hoặc thủ công → validate cap → posting + ledger | Vượt cap hoặc debt âm/mismatch chưa có contract: chặn; allocation lại không cash |
| UF-CASH-06 | Hóa đơn/Vận đơn → xác nhận COD thực nhận → kiểm phần còn lại → cùng handler → phiếu thu | Giao thành công không tự thu; custody/ship allocation phức tạp Pending |
| UF-CASH-07 | Chuyển quỹ → nguồn/đích khác nhau → tiền → đủ quỹ → ghi 2 vế → cập nhật | Thiếu tiền, trùng quỹ, lỗi một vế: không ghi |
| UF-CASH-08 | Mở phiếu → sửa ghi chú/assignee → quyền → lưu audit | Sửa số tiền khóa; đổi quỹ/thời gian qua điều chỉnh, gate pending |
| UF-CASH-09 | Hủy phiếu ghi nhầm → lý do → kiểm nguồn/phân bổ/quỹ → hoàn tác toàn bộ → giữ lịch sử | Nếu tiền đã thực chuyển, dùng phiếu đối ứng; chưa có reversal an toàn thì không mở |
| UF-CASH-10 | Chọn dòng hoặc toàn tập lọc → kiểm quyền → xuất; Lưu & In → commit → print | In lỗi/hủy không rollback; không tạo bản sao tài chính |
| UF-CASH-11 | Admin thiết lập quỹ, loại, số dư đầu kỳ → audit | Cutover, số dư âm/backdate và UI cụ thể còn Pending |

[Đặc tả](../../02-screen-specs/so-quy/SCR-CASH-001.md)
