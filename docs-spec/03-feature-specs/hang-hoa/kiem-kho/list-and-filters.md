# FT-IC-001–005, 010–011 — Danh sách và bộ lọc (v1.0)

| ID | Chức năng |
|---|---|
| FT-IC-001 | Xem danh sách |
| FT-IC-002 | Tìm mã phiếu |
| FT-IC-003 | Ngày tạo |
| FT-IC-004 | Trạng thái |
| FT-IC-005 | Người tạo |
| FT-IC-010 | Chọn phiếu |
| FT-IC-011 | Đánh dấu quan trọng |

## Danh sách
Sắp xếp ngày tạo mới nhất lên đầu. Mặc định 20 phiếu/trang, lựa chọn 10/20/50/100. Hiển thị khoảng bản ghi, tổng bản ghi, trang trước/sau/số trang. Tìm kiếm mã chứa từ khóa, bỏ khoảng trắng đầu cuối, không phân biệt hoa thường (baseline đề xuất từ v0.1). Debounce thuộc thiết kế kỹ thuật. Không có kết quả thì báo rõ. Icon tìm kiếm nâng cao chưa chốt.

## Bộ lọc
- Ngày tạo: tham chiếu [FT-COMMON-001](../../common/FT-COMMON-001-date-filter.md), thêm Tùy chỉnh; mặc định Tháng này. Tùy chỉnh từ/đến ngày hợp lệ, tính đủ hai đầu ngày giờ Việt Nam. Lọc ngày tạo chứ không phải ngày cân bằng.
- Trạng thái: mặc định Phiếu tạm + Đã cân bằng kho, không chọn Đã hủy. Chọn nhiều theo OR; chọn cả ba hoặc bỏ cả ba đều hiển thị mọi trạng thái.
- Người tạo: searchable multi-select theo ID, hiển thị tên, tìm theo tên/mã; không chọn = tất cả; bao gồm nhân viên đã nghỉ việc kèm nhãn Ngừng hoạt động.
- Ngôi sao tiêu đề bật/tắt lọc phiếu quan trọng riêng tài khoản. Mặc định không lọc.
- Giữa nhóm tìm kiếm, ngày, trạng thái, người tạo, quan trọng kết hợp AND.
- Khôi phục mặc định: xóa tìm kiếm, người tạo, lọc quan trọng, lựa chọn phiếu; ngày Tháng này, hai trạng thái mặc định, trang 1. Khôi phục cột riêng.

## Tương tác
Click hàng mở chi tiết; click checkbox/ngôi sao không mở. Chỉ một phiếu mở; click lại thu gọn. Chuyển trang đóng chi tiết. Đổi bộ lọc về trang 1, thu gọn nếu phiếu không còn. Chỉ áp dụng phản hồi truy vấn mới nhất.

Checkbox tiêu đề chọn trang hiện tại, không chọn toàn bộ kết quả. Giữ lựa chọn qua trang và khi đổi kích thước trang (baseline bổ sung), hiển thị tổng số đã chọn, có bỏ chọn tất cả. Đổi tìm kiếm hoặc lọc xóa lựa chọn. Bỏ phiếu không còn hợp lệ hoặc mất quyền; không được tự động mở rộng xuất toàn bộ khi lựa chọn bị vô hiệu hóa (khuyến nghị an toàn, cần kiểm tra UX). Không hủy hàng loạt.

Ngôi sao lưu riêng tài khoản, giữ sau tải lại/đăng nhập; không đổi trạng thái/tồn. Bỏ sao trong chế độ lọc quan trọng thì phiếu biến mất, loại khỏi lựa chọn nếu có. 
Quay lại từ lập phiếu: giữ từ khóa, lọc và phân trang; nếu trang cũ không hợp lệ chọn trang hợp lệ gần nhất. Việc giữ checkbox khi rời trang chưa chốt, đề xuất xóa để tránh xuất nhầm.

Xem [BR-IC](../../../04-business-rules/stocktake-rules.md).
