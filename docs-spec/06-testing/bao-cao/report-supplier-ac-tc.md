# Acceptance criteria / Test cases — Báo cáo nhà cung cấp

Thiết kế, chưa chạy ứng dụng. Các test liên quan gate chỉ thực thi sau khi gate được đóng.

| ID | Given / When | Then |
|---|---|---|
| AC-RSUP-001 / TC-RSUP-001 | 3 NCC như ảnh 3 | Tổng 13.209.000 và count 3 |
| AC-RSUP-002 / TC-RSUP-002 | Nhập 100k, trả kỳ sau 30k | Kỳ đầu 100k, kỳ sau −30k |
| AC-RSUP-003 / TC-RSUP-003 | Phiếu nhập tạm 100k | Không tính |
| AC-RSUP-004 / TC-RSUP-004 | Phiếu hoàn thành 100k, đã trả 20k | Giá trị nhập 100k, nợ phát sinh ròng 80k |
| AC-RSUP-005 / TC-RSUP-005 | Trả 100k, NCC thực hoàn 40k | Giá trị trả 100k, nợ ròng giảm 60k |
| AC-RSUP-006 / TC-RSUP-006 | Điều chỉnh hoặc chiết khấu thanh toán giảm nợ | Không đổi giá trị nhập |
| AC-RSUP-007 / TC-RSUP-007 | Một SKU tặng có giá nhập 0 | SL nhập tăng, giá trị 0 |
| AC-RSUP-008 / TC-RSUP-008 | Phiếu nhập có nhiều payment | Tổng phiếu chỉ tính một lần |
| AC-RSUP-009 / TC-RSUP-009 | Có 12 NCC | Chart tối đa 10, bảng/tổng đủ 12 |
| AC-RSUP-010 / TC-RSUP-010 | NCC inactive có giao dịch | Vẫn có trong báo cáo lịch sử |
| AC-RSUP-011 / TC-RSUP-011 | Thiếu snapshot hoặc quyền | N/A/lỗi hoặc từ chối; không giả 0 |
| AC-RSUP-012 / TC-RSUP-012 | Xuất/In snapshot | Tổng và bộ lọc giống preview; không mutation |
| AC-RSUP-013 / TC-RSUP-013 | Mở màn đúng quyền | Biểu đồ/Nhập hàng/Tuần này; không nhóm/chi nhánh. |
| AC-RSUP-014 / TC-RSUP-014 | Ngày đầu sau ngày cuối | Từ chối; không gọi truy vấn lỗi. |
| AC-RSUP-015 / TC-RSUP-015 | Tuần chứa ngày 05/12/2026 | Bắt đầu 30/11 theo VN; cutoff hiện tại. |
| AC-RSUP-016 / TC-RSUP-016 | Chọn 2 NCC và khoảng ngày | OR theo NCC, AND theo kỳ; không chọn là tất cả. |
| AC-RSUP-017 / TC-RSUP-017 | Tìm tên có dấu/không dấu hoặc mã/điện thoại | Kết quả đúng ID và quyền. |
| AC-RSUP-018 / TC-RSUP-018 | Đổi mode khi đang lọc | Giữ lọc; tổng bảng không bị Top10 giới hạn. |
| AC-RSUP-019 / TC-RSUP-019 | Hai NCC cùng nhập thuần | Tie theo mã/ID; không pad dưới 10. |
| AC-RSUP-020 / TC-RSUP-020 | Chỉ có trả hàng kỳ này | Giá trị thuần âm; trả hiển thị dương. |
| AC-RSUP-021 / TC-RSUP-021 | Nợ đầu 5m, tăng 10m, giảm 7m | Nợ cuối 8m; không đếm lặp phiếu chi. |
| AC-RSUP-022 / TC-RSUP-022 | NCC không hoạt động và số dư đầu kỳ khác 0 | Công nợ vẫn có dòng khi UI gate đóng. |
| AC-RSUP-023 / TC-RSUP-023 | Trả 100k, hoàn 40k, cấn 60k | Ledger giảm 100k/tăng 40k; ròng giảm 60k. |
| AC-RSUP-024 / TC-RSUP-024 | Hai đơn vị của cùng SKU, factor snapshot khác nhau | Không nhân bản tồn hoặc cộng đơn vị không tương thích. |
| AC-RSUP-025 / TC-RSUP-025 | Mất quyền sau tạo snapshot | Từ chối export hoặc tải lại; không rò. |
| AC-RSUP-026 / TC-RSUP-026 | Excel ghi mã và chuỗi =HYPERLINK | Mã text, tiền numeric, chuỗi không chạy công thức. |
| AC-RSUP-027 / TC-RSUP-027 | Báo cáo không có dữ liệu vs nguồn lỗi | Empty khác Error, N/A khác 0. |
| AC-RSUP-028 / TC-RSUP-028 | Chọn hai mối quan tâm chưa có ảnh | Chưa kích hoạt trước gate; không tự mở. |
| AC-RSUP-029 / TC-RSUP-029 | Thao tác in/export báo cáo | Không ghi kho, nợ, quỹ, NCC hoặc giá vốn. |
| AC-RSUP-030 / TC-RSUP-030 | Giảm toàn phiếu có dư làm tròn | Tổng phân bổ khớp snapshot phiếu, không trừ lặp. |
