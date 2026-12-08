# FT-COMMON-006 — Report Chart

Mã đã kiểm tra không trùng trong ZIP nguồn. Chức năng dùng chung được duyệt trong RSALES-D012; cấu hình kỹ thuật chưa chốt.

| Hợp đồng | Hành vi |
|---|---|
| Input | Kết quả đã phân quyền, mối quan tâm, basis, kỳ, bộ lọc, đơn vị nhóm, series và tổng từ engine chung |
| Dấu | Trục zero; giá trị âm, dương và 0; N/A không vẽ như 0 |
| Tooltip | Tên nhóm, kỳ, chỉ số, giá trị chính xác, đơn vị; không rò rỉ field bị cấm |
| Thời gian | Cột doanh thu thuần; nhóm ngày/tháng/năm, hiển thị rõ |
| Lợi nhuận | So sánh doanh thu thuần giao dịch, giá vốn ròng, lợi nhuận gộp |
| Giảm giá | Tổng giảm giá theo thời gian |
| Trả hàng | Giá trị hàng trả theo thời gian; dấu trình bày ghi rõ |
| Nhân viên | Doanh thu thuần nhóm theo ID người bán |
| State | Loading, Empty, Error, Forbidden, N/A/thiếu dữ liệu |
| Chuyển view | Giữ bộ lọc; dùng chung engine/snapshot với Viewer; không cộng lại từ trang hiện tại |
| Export | Không xuất chart riêng ở SCR-REPORT-002; chỉ Report mode |

PROPOSED: hỗ trợ keyboard/focus tương đương hover, định dạng VND, nhãn series và không chỉ dựa vào màu; lựa chọn thư viện, responsive, ngưỡng nhóm, max point, hiệu năng Pending. Không tự tạo quyền click để sửa giao dịch. [Viewer](FT-COMMON-005-report-viewer.md) · [Màn hình](../../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md).

## SCR-REPORT-003

Thanh ngang Top10 theo SL đặt, tie mã; không xếp chung đại lượng không có cơ sở so sánh. Gộp Product, tooltip mã/tên/đơn vị/SL/giá trị. Không export riêng. [SCR-REPORT-003](../../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md)

## SCR-REPORT-004

Hai chart thanh ngang độc lập theo DT thuần giao dịch và SL ròng; tối đa 10, tie ổn định, âm được giữ, tooltip chính xác, đơn vị tương thích, chung bộ lọc/snapshot với viewer. Không dùng basis thực thu của Dashboard cho chart ngày bán; không export riêng. [SCR-REPORT-004](../../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md).
