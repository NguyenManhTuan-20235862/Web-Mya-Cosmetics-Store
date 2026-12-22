# Ca kiểm thử và Edge Cases SCR-IC-001 v1.0

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Chưa chạy test; các ca nghiệp vụ nguồn chỉ khả thi khi dependency đã chốt.

**Chặng 149.1 · quyết định 23/12/2026:** [FT-IC-018](../../../03-feature-specs/hang-hoa/kiem-kho/stocktake-actions.md) hoãn vì không cho sửa tồn trực tiếp tại Hàng hóa. TC-IC-038/039/041/042/044 và EC-IC-027/028 chỉ phần sinh phiếu tự động từ Hàng hóa được ghi Hoãn; các kiểm thử transaction, retry và audit của phiếu kiểm kho thủ công vẫn giữ. Tồn đầu kỳ (TC-IC-040) theo quyết định và dữ liệu mở ở PM-19/DATA-01.

## Test Cases

| Mã | Given/When | Then |
| --- | --- | --- |
| TC-IC-001 | Mở lần đầu | 20 phiếu, mới nhất lên đầu |
| TC-IC-002 | Tìm một phần mã | Hiển thị mã phù hợp |
| TC-IC-003 | Bỏ chọn tất cả trạng thái | Hiện mọi trạng thái |
| TC-IC-004 | Chọn nhiều người tạo | Phiếu thuộc các người đã chọn |
| TC-IC-005 | Chọn nhân viên nghỉ việc | Tìm được lịch sử |
| TC-IC-006 | Ngày bắt đầu sau ngày kết thúc | Không áp dụng khoảng sai |
| TC-IC-007 | Chọn 100/trang | Tối đa 100 |
| TC-IC-008 | Tài khoản A đánh dấu | B không bị ảnh hưởng |
| TC-IC-009 | Ngôi sao tiêu đề | Chỉ phiếu quan trọng |
| TC-IC-010 | Chọn phiếu rồi chuyển trang | Giữ lựa chọn |
| TC-IC-011 | Đổi bộ lọc khi đã chọn | Xóa lựa chọn |
| TC-IC-012 | Khôi phục mặc định | Lọc ban đầu |
| TC-IC-013 | Click hàng | Mở inline |
| TC-IC-014 | Click hàng khác | Đóng phiếu trước |
| TC-IC-015 | Click mã SKU | Mở chi tiết hàng |
| TC-IC-016 | Tồn -5, thực tế 11 | Lệch +16 |
| TC-IC-017 | Tồn 10, thực tế 8 | Lệch -2 |
| TC-IC-018 | Chưa nhập thực tế | Không coi là 0 |
| TC-IC-019 | Đổi giá vốn sau cân bằng | Phiếu cũ không đổi |
| TC-IC-020 | Hủy phiếu tạm | CANCELLED, không đổi tồn |
| TC-IC-021 | Sao chép BALANCED | SKU và tồn hiện tại |
| TC-IC-022 | Sao chép có ghi chú | Ghi chú mới trống |
| TC-IC-023 | Sao chép rồi thoát | Không tạo phiếu |
| TC-IC-024 | Sao chép SKU ngừng kinh doanh | Cảnh báo |
| TC-IC-025 | Sửa ghi chú BALANCED | Không đổi tồn |
| TC-IC-026 | Sửa ghi chú thành công | Audit trước/sau |
| TC-IC-027 | API sửa SL BALANCED | Từ chối |
| TC-IC-028 | Bỏ tick mã phiếu | Ẩn cột |
| TC-IC-029 | Bỏ cột cuối | Không cho phép |
| TC-IC-030 | Tải lại | Giữ cấu hình |
| TC-IC-031 | Khôi phục cột | Đúng mặc định |
| TC-IC-032 | Chọn phiếu ở hai trang rồi xuất | Chỉ phiếu chọn |
| TC-IC-033 | Không chọn rồi xuất | Toàn bộ kết quả lọc |
| TC-IC-034 | Ẩn cột rồi xuất | Theo mẫu độc lập |
| TC-IC-035 | Xuất từ chi tiết | Chỉ phiếu hiện tại |
| TC-IC-036 | CSV tiếng Việt | Không lỗi mã hóa |
| TC-IC-037 | Thiếu quyền giá vốn | Không có dữ liệu bị giới hạn trong file |
| TC-IC-038 | Chỉnh tồn -5 thành 11 | Phiếu +16 |
| TC-IC-039 | Chỉ sửa thông tin khác | Không sinh phiếu |
| TC-IC-040 | SKU có tồn đầu | Có chứng từ |
| TC-IC-041 | Cập nhật tồn thất bại | Không có phiếu BALANCED sai |
| TC-IC-042 | Gửi trùng yêu cầu | Không điều chỉnh hai lần |
| TC-IC-043 | Hoàn thành kiểm kho | Dashboard cập nhật tồn |
| TC-IC-044 | Phiếu tự động | Một hoạt động chính |
| TC-IC-045 | Kiểm kho | Doanh thu không tăng |
| TC-IC-046 | Quay lại từ lập phiếu | Giữ lọc và trang |
| TC-IC-047 | Mobile | Không tràn ngang trang |
| TC-IC-048 | Hai người sửa cùng phiếu | Phát hiện xung đột |

## Edge Cases

| Mã | Tình huống | Xử lý |
| --- | --- | --- |
| EC-IC-001 | Không có phiếu trong kỳ | Empty |
| EC-IC-002 | Không tìm thấy mã | No results |
| EC-IC-003 | Ngày bắt đầu sau ngày kết thúc | Validation |
| EC-IC-004 | Bỏ chọn mọi trạng thái | Hiện tất cả |
| EC-IC-005 | Người tạo nghỉ việc | Giữ lịch sử |
| EC-IC-006 | SKU ngừng kinh doanh | Giữ chi tiết lịch sử |
| EC-IC-007 | Tồn âm | Hiển thị dấu |
| EC-IC-008 | Thiếu giá vốn | Không gán 0 |
| EC-IC-009 | Lệch tăng và giảm | Tính riêng nhóm; tổng ròng = tăng − giảm |
| EC-IC-010 | Hủy BALANCED | Khóa tới khi chốt |
| EC-IC-011 | Có giao dịch sau cân bằng | Không ghi đè tồn cũ |
| EC-IC-012 | Hai người thao tác cùng phiếu | Phát hiện xung đột |
| EC-IC-013 | Bỏ tất cả cột | Giữ ít nhất một |
| EC-IC-014 | Xuất không dữ liệu | Thông báo |
| EC-IC-015 | Thiếu quyền giá vốn | Không trả dữ liệu |
| EC-IC-016 | Đổi lọc khi mở phiếu | Đóng nếu không còn kết quả |
| EC-IC-017 | Tồn đổi sau cân bằng | Giữ snapshot |
| EC-IC-018 | Nhấn hủy/lưu liên tục | Không xử lý trùng |
| EC-IC-019 | Bỏ mọi trạng thái | Hiển thị tất cả |
| EC-IC-020 | Ẩn mã kiểm kho | Vẫn mở chi tiết |
| EC-IC-021 | Ẩn hết cột | Chặn cột cuối |
| EC-IC-022 | Chọn rồi chuyển trang | Giữ lựa chọn |
| EC-IC-023 | Chọn rồi đổi lọc | Xóa lựa chọn |
| EC-IC-024 | Sao chép SKU ngừng kinh doanh | Cảnh báo, không bỏ ngầm |
| EC-IC-025 | Sao chép phiếu cũ | Không lấy thực tế cũ |
| EC-IC-026 | Giá vốn đổi | Giữ snapshot |
| EC-IC-027 | Sinh phiếu thất bại | Hoàn tác điều chỉnh |
| EC-IC-028 | Phiếu tự động trùng | Một lần |
| EC-IC-029 | Nhân viên nghỉ việc | Giữ lịch sử và lọc được |
| EC-IC-030 | CSV tiếng Việt | UTF-8 |
| EC-IC-031 | Nội dung công thức nguy hiểm | Trung hòa |
| EC-IC-032 | Thu hồi quyền giá vốn | Không trả dữ liệu |
| EC-IC-033 | Sửa ghi chú đồng thời | Phát hiện xung đột |
| EC-IC-034 | Hai tài khoản đánh dấu | Độc lập |
| EC-IC-035 | Bỏ sao khi lọc quan trọng | Phiếu biến mất |
| EC-IC-036 | Chọn nhiều trang | Giữ |
| EC-IC-037 | Đổi từ khóa | Xóa lựa chọn |
| EC-IC-038 | Bỏ cột cuối | Không cho |
| EC-IC-039 | Nhân viên nghỉ việc | Lọc được |
| EC-IC-040 | Sao chép rồi thoát | Không tạo bản ghi |
| EC-IC-041 | Sao chép SKU ngừng kinh doanh | Cảnh báo trước hoàn thành |
| EC-IC-042 | Sửa ghi chú nhiều lần | Audit từng thay đổi |
| EC-IC-043 | SKU tồn đầu | Có chứng từ |
| EC-IC-044 | Tồn không đổi | Không tạo phiếu |
| EC-IC-045 | Sinh phiếu nhưng cập nhật tồn lỗi | Hoàn tác cả hai |
| EC-IC-046 | Quay về danh sách | Khôi phục lọc và trang |
| EC-IC-047 | Trang không còn | Trang hợp lệ gần nhất |
| EC-IC-048 | Tồn/giá vốn thay đổi | Snapshot bất biến |


## Bổ sung kiểm thử từ IC-DEC-21/22/24

| Mã | Dữ liệu / thao tác | Kết quả mong đợi |
|---|---|---|
| TC-IC-049 | Lệch tăng 16, giảm 5 | Tổng chênh lệch +11; không hiển thị 21 dưới nhãn này |
| TC-IC-050 | Giá trị tăng 1.920.000, giảm 1.000.000 | Tổng giá trị lệch +920.000 |
| TC-IC-051 | Yêu cầu hủy BALANCED qua UI hoặc API | Bị chặn, không thay đổi phiếu/tồn/giá vốn |
