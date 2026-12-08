# FT-COMMON-005 — Report Viewer

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


CONFIRMED D09–23, D65–76 và Q05–06. Tái sử dụng cả 7 trang; chỉ SCR-REPORT-001 có baseline. Không phải engine chỉnh mẫu kế toán.

| Thành phần | Hành vi |
|---|---|
| Report data | Một kết quả đọc có kỳ, mode, cơ sở ngày, bộ lọc thực thi, scope quyền, thời điểm lập và dữ liệu/tổng tương ứng. |
| Hướng giấy | Dọc mặc định; ngang; đổi hướng không đổi số. |
| Điều hướng | Đầu/cuối/trước/sau và số trang hợp lệ; vô hiệu khi không có trang tương ứng. |
| Zoom/fullscreen | Chỉ thay hiển thị. |
| Tìm nội dung | Tìm trong kết quả hiện có, không đổi điều kiện lọc. |
| Làm mới | Yêu cầu snapshot mới theo bộ lọc; không sửa dữ liệu nguồn. |
| Xuất | PDF theo bố cục; Excel toàn bộ kết quả lọc, giá trị số dạng numeric; không chỉ trang hiện tại; kiểm quyền trước khi xuất. |
| In | Dùng dữ liệu của preview; hủy in không ảnh hưởng nguồn. |
| Header/footer | Tên shop, tiêu đề, kỳ, thời điểm lập; số trang; tổng cuối. Không bắt buộc hiển thị chi nhánh. |

PROPOSED thiết kế kỹ thuật: snapshot ngắn hạn hoặc cùng phiên bản đọc nhất quán; không lưu thành hồ sơ nghiệp vụ; thời hạn, kích thước, API, cache và xử lý export lớn Pending. Khi thay bộ lọc mà tải lỗi, không gắn nhãn bộ lọc mới lên snapshot cũ; đánh dấu rõ dữ liệu cũ hoặc xóa vùng kết quả. Backend kiểm tra lại quyền kể cả khi quyền đổi giữa preview và export. Nếu snapshot không còn truy xuất được, yêu cầu làm mới; không xuất âm thầm dữ liệu mới dưới nhãn cũ. Mã quyền và chính sách lưu audit chưa chốt kỹ thuật.

## SCR-REPORT-002

Hiện 2/7 màn có baseline; Báo cáo bán hàng dùng chung viewer với [Report Chart](FT-COMMON-006-report-chart.md). Xuất tất cả chỉ Report mode, toàn bộ kết quả và chi tiết; không xuất chart riêng. Các điều kiện snapshot/quyền giữ nguyên.
