# Acceptance criteria cấp hệ thống v1.0

Trạng thái: SPECIFIED — chưa chạy; các test sau là mục tiêu nghiệm thu theo SFB, không phải kết quả. [Baseline](../08-system-review/System_Functional_Baseline_v1.0.md).

| ID | Given / When | Then |
|---|---|---|
| SYS-AC-01 | Tồn 2, xuất 3 tại shop | Chặn; không ghi movement hoặc hoàn tất xuất; không giảm tồn |
| SYS-AC-02 | Tồn 2, 2 request xuất 2 đồng thời | Tối đa 1 thành công; tồn không âm; không có ghi nhận dở dang |
| SYS-AC-03 | Cùng SKU nhiều dòng và UOM, tổng quy đổi vượt tồn | Chặn theo tổng đơn vị cơ bản |
| SYS-AC-04 | Phiếu đặt vượt tồn | Cho phép theo BOOK; không giữ hoặc giảm tồn |
| SYS-AC-05 | Hóa đơn giao hàng / Đã lấy hàng / giao lại | Tạo hóa đơn chưa xuất; chỉ xuất một lần ở Đã lấy hàng, đủ tồn; thiếu tồn chặn mốc xuất |
| SYS-AC-06 | SKU có tồn âm từ dữ liệu cũ | Hiển thị dấu âm; không tự set 0; đường phục hồi/cost vẫn gate |
| SYS-AC-07 | Nhận hàng trả đủ điều kiện và hoàn tiền ở thời điểm khác | Hai sự kiện riêng; kho chỉ nhập phần hợp lệ; quỹ chỉ chi tiền thực; chống lặp |
| SYS-AC-08 | Trả vượt số lượng nguồn còn trả | Chặn; không tạo dòng tiền/kho; RET-002 chỉ bật khi gate đóng |
| SYS-AC-09 | Đổi hàng hoặc Trả nhanh (DEC-174-001/002/003, ADR 0024) | Cặp phiếu trả + hóa đơn mới nguyên tử, retry không trùng; chỉ PT/PC thực chênh, cấn nợ cũ đúng, Staff không chi; Trả nhanh Admin, có giá/lý do; hàng hỏng không nhập tồn bán hay đảo giá vốn. |
| SYS-AC-10 | Cọc đã thu chuyển sang hóa đơn | Phân bổ một lần; không sinh thu tiền lặp |
| SYS-AC-11 | Retry cùng sự kiện thu/chi | Không nhân bản chứng từ, công nợ hoặc doanh thu |
| SYS-AC-12 | Giao thành công chưa xác nhận COD thực nhận | Không ghi thu COD tự động |
| SYS-AC-13 | COD thực nhận hợp lệ theo quyền | Ghi đúng một khoản thực nhận; loại phí thu hộ theo BR-REV |
| SYS-AC-14 | Hủy chứng từ đã posting nhưng chưa có hợp đồng reversal | Chặn; giữ lịch sử; không xóa vật lý |
| SYS-AC-15 | Đối soát Dashboard và báo cáo khác basis | UI/export ghi rõ basis; không báo sai lệch chỉ do khác basis |
| SYS-AC-16 | Thay bảng giá, hệ số hoặc hồ sơ hiện tại | Chứng từ đã ghi nhận không đổi snapshot |
| SYS-AC-17 | Allocation có phần dư | Tổng phân bổ khớp nguồn; quy tắc chia phần dư chi tiết còn gate |
| SYS-AC-18 | Điều chỉnh nợ tổng | Không tự sửa nợ chi tiết, không sinh thu/chi hoặc doanh thu |
| SYS-AC-19 | Mở POS, danh sách, báo cáo, lọc, export | Không có Kênh bán trong phạm vi mới |
| SYS-AC-20 | Staff thiếu quyền truy cập giá vốn hoặc báo cáo lợi nhuận qua API/URL/export | Từ chối hoặc lọc dữ liệu đúng quyền; không rò aggregate |
| SYS-AC-21 | Hành động trên chứng từ có Pending nghiệp vụ | Không mở ghi thực chỉ vì đã có nút UI hoặc ảnh |
| SYS-AC-22 | Retry chuyển hoàn hoặc trả hàng cùng lượng đã nhập | Không nhập lại lượng đã ghi nhận; tham chiếu nguồn và chống trùng |

## Bổ sung chỉ mục v1.5

[06-testing/settings-security-lock-audit-ac-tc-v1.5.md](settings-security-lock-audit-ac-tc-v1.5.md) · [08-system-review/reviews/System_Decision_Reconciliation_v1.4.md](../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md) · [08-system-review/System_Traceability_Catalog_v1.5.md](../09-archive/previous-versions/System_Traceability_Catalog_v1.5.md). Không chạy test; AC/TC cũ trái override không dùng để nghiệm thu.
