# Luồng lập phiếu — Functional Baseline v1.0 giới hạn

1. Mở mới → tìm hàng/chọn NCC hoặc tạo từ modal → chọn đơn vị → nhập số lượng/giá/giảm → tổng tự tính. Các dữ liệu chưa đủ biểu diễn null và cảnh báo, không cho hoàn thành.
2. Lưu tạm → xác thực cấu trúc, ít nhất một dòng → cấp code nếu chưa có → lưu DRAFT → mở chi tiết. Không phát sinh inventory/financial. Mở lại draft từ IMP-001 dùng cùng form; kiểm tra SKU/NCC/đơn vị trước hoàn thành. Hành vi giữ hay đổi giá khi đổi đơn vị trên dòng cũ cần xác nhận UI.
3. Hoàn thành → validate toàn bộ (bao gồm quyền và dữ liệu mới nhất) → preview số lượng, tiền, nợ → xác nhận → kiểm tra phiên bản và tồn → ghi transaction có operationId → nhận RECEIVED → mở chi tiết. Nếu bất kỳ bước ghi lỗi, rollback, không có biến động hoặc bút toán rời rạc. Phương án giao dịch xuyên dịch vụ là thiết kế kỹ thuật Pending; không triển khai trước khi chứng minh invariant.
4. Import → tải mẫu → đọc file → preview theo từng hàng và lỗi → xác nhận quy tắc xung đột → áp vào draft đang mở; không tự lưu/hoàn thành. Kiểm file type/size, không chạy macro hoặc formula; mapping code theo đơn vị, đọc mã dạng chuỗi giữ số 0. Giới hạn file và mẫu chính thức Pending.
5. Thoát/đổi màn → nếu dirty thì hỏi bỏ thay đổi, nếu không thì thoát. Lỗi quyền, hết phiên, duplicate submit, xung đột và timeout có thông báo rõ; bảo toàn dữ liệu khi an toàn, không ghi đè âm thầm.


[Spec](../../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md).
