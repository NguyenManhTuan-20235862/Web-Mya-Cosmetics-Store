# Nghiệm thu SCR-IC-001 v1.0

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Chưa chạy kiểm thử. AC phụ thuộc mẫu xuất/in, RBAC, định giá, cân bằng và module nguồn chỉ nghiệm thu hoàn chỉnh sau khi giải quyết dependency. AC-IC-022 chỉ hủy DRAFT. 

**Chặng 149.1 · quyết định 23/12/2026:** Không sửa tồn trực tiếp trên trang Hàng hóa. [FT-IC-018](../../../03-feature-specs/hang-hoa/kiem-kho/stocktake-actions.md) hoãn; AC-IC-074/075 và phần tự động từ Hàng hóa của AC-IC-077/078 không áp dụng cho phạm vi hiện tại. Điều chỉnh tồn qua phiếu kiểm kho riêng; giữ yêu cầu transaction, chống gửi trùng, snapshot và audit. AC-IC-022/045/058 bổ sung kiểm chứng ở database: cấm đổi trạng thái hoặc nội dung đã chốt, chỉ cho sửa ghi chú kèm phiên bản/thời điểm thay đổi.

| Mã | Nội dung |
| --- | --- |
| AC-IC-001 | Menu Hàng hóa không có trang cha riêng |
| AC-IC-002 | Không có menu Xuất dùng nội bộ và Xuất hủy |
| AC-IC-003 | Hiển thị danh sách phiếu |
| AC-IC-004 | Hỗ trợ 15 cột dữ liệu |
| AC-IC-005 | Tìm theo mã phiếu |
| AC-IC-006 | Lọc ngày tạo |
| AC-IC-007 | Khoảng ngày tùy chỉnh |
| AC-IC-008 | Lọc nhiều trạng thái |
| AC-IC-009 | Lọc theo người tạo |
| AC-IC-010 | Mở chi tiết trực tiếp trong bảng |
| AC-IC-011 | Thông tin người/ngày tạo và cân bằng |
| AC-IC-012 | Danh sách SKU trong phiếu |
| AC-IC-013 | Tìm theo mã hàng trong chi tiết |
| AC-IC-014 | Tìm theo tên hàng trong chi tiết |
| AC-IC-015 | SL chênh lệch từng dòng đúng; tổng ròng = tăng − giảm, giá trị lệch ròng theo giá vốn Inventory |
| AC-IC-016 | Hiển thị tồn âm |
| AC-IC-017 | Tùy chỉnh cột |
| AC-IC-018 | Tick hiển thị cột |
| AC-IC-019 | Bỏ tick ẩn cột |
| AC-IC-020 | Xuất tổng quan (mẫu pending) |
| AC-IC-021 | Xuất chi tiết (mẫu pending) |
| AC-IC-022 | Hủy theo quy tắc: chỉ DRAFT; BALANCED bị cấm ở cả UI và backend |
| AC-IC-023 | Sao chép |
| AC-IC-024 | In phiếu (mẫu pending) |
| AC-IC-025 | Lưu thông tin hợp lệ |
| AC-IC-026 | + Kiểm kho mở màn lập phiếu |
| AC-IC-027 | Dữ liệu lịch sử không đổi theo tồn hiện tại |
| AC-IC-028 | Kiểm tra quyền truy cập và thao tác |
| AC-IC-029 | Không làm lộ giá vốn trái quyền |
| AC-IC-030 | Desktop, Tablet, Mobile |
| AC-IC-031 | Sắp xếp ngày tạo mới nhất |
| AC-IC-032 | Đánh dấu/bỏ đánh dấu phiếu |
| AC-IC-033 | Checkbox chọn phiếu xuất |
| AC-IC-034 | 5 kỳ và tùy chỉnh |
| AC-IC-035 | Bỏ mọi trạng thái hiển thị tất cả |
| AC-IC-036 | Lọc nhiều người tạo |
| AC-IC-037 | 20 phiếu/trang mặc định |
| AC-IC-038 | 10/20/50/100 |
| AC-IC-039 | Chỉ mở một phiếu |
| AC-IC-040 | Click SKU mở hàng hóa |
| AC-IC-041 | Giá trị phiếu dùng giá vốn khi cân bằng |
| AC-IC-042 | Giá vốn mới không ghi đè phiếu cũ |
| AC-IC-043 | Sao chép lấy tồn hiện tại |
| AC-IC-044 | Sao chép không lấy số đếm cũ |
| AC-IC-045 | BALANCED chỉ sửa ghi chú |
| AC-IC-046 | Sửa ghi chú không đổi tồn |
| AC-IC-047 | Điều chỉnh tồn trực tiếp có chứng từ |
| AC-IC-048 | Cấu hình cột riêng tài khoản |
| AC-IC-049 | Cho ẩn mã phiếu |
| AC-IC-050 | XLSX và CSV |
| AC-IC-051 | Xuất đúng phiếu chọn |
| AC-IC-052 | Không chọn xuất toàn bộ kết quả lọc |
| AC-IC-053 | Cấu hình cột không ảnh hưởng xuất |
| AC-IC-054 | Phân quyền riêng nhóm thao tác |
| AC-IC-055 | Kiểm kho không tăng doanh thu |
| AC-IC-056 | Cân bằng cập nhật tồn Dashboard |
| AC-IC-057 | In phiếu |
| AC-IC-058 | BALANCED không sửa số liệu |
| AC-IC-059 | Ngôi sao lưu riêng tài khoản |
| AC-IC-060 | Ngôi sao tiêu đề bật/tắt lọc quan trọng |
| AC-IC-061 | Chuyển trang giữ lựa chọn |
| AC-IC-062 | Hiển thị tổng số chọn |
| AC-IC-063 | Đổi lọc xóa lựa chọn |
| AC-IC-064 | Không ẩn toàn bộ cột |
| AC-IC-065 | Khôi phục bộ lọc |
| AC-IC-066 | Khôi phục cột |
| AC-IC-067 | Lọc nhân viên ngừng hoạt động |
| AC-IC-068 | Tuân thủ ma trận trạng thái |
| AC-IC-069 | Sao chép không giữ ghi chú |
| AC-IC-070 | Sao chép chưa lưu không tạo bản ghi |
| AC-IC-071 | Cảnh báo SKU ngừng kinh doanh |
| AC-IC-072 | Snapshot số lượng và giá vốn |
| AC-IC-073 | Audit ghi chú trước/sau |
| AC-IC-074 | Điều chỉnh trực tiếp tạo BALANCED khi đủ quyền |
| AC-IC-075 | Tồn không đổi không tạo phiếu |
| AC-IC-076 | Tồn đầu có chứng từ |
| AC-IC-077 | Chứng từ và điều chỉnh nguyên tử |
| AC-IC-078 | Không trùng hoạt động Dashboard |
| AC-IC-079 | Phân biệt giá vốn tạm tính và đã chốt |
| AC-IC-080 | Chọn loại xuất trước định dạng |
| AC-IC-081 | Xuất từ chi tiết chỉ phiếu hiện tại |
| AC-IC-082 | Quay lại giữ lọc và phân trang |
