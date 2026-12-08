# Luồng danh sách và inline Nhập hàng

1. Vào danh sách → tải defaults → tìm/lọc → page/select/star → mở inline → xem hoặc điều hướng. Không ghi dữ liệu khi chỉ xem/lọc.
2. Hủy draft → kiểm quyền và trạng thái hiện tại → popup xác nhận → cập nhật trạng thái nếu còn draft → refresh row, detail, audit. Bỏ qua không thay đổi. Nếu bị hoàn thành đồng thời, chặn hủy và báo stale state; không thực hiện reversal.
3. Lưu metadata/ghi chú → xác thực allowlist theo trạng thái và quyền → server kiểm tra phiên bản → thành công refresh danh sách/detail; lỗi giữ giá trị đang nhập và thông báo; không cho sửa hàng/tài chính của RECEIVED. Hành vi dirty discard chi tiết là đề xuất UI, không khẳng định KiotViet.
4. Sao chép → chuẩn bị bản nháp mới NCC/dòng hàng → mở IMP-002 → chưa ghi tồn/nợ; không copy mã, ID chứng từ, lịch sử thanh toán. Đề xuất chưa tạo bản ghi cho đến lưu theo common; trường giá/giảm giá/ghi chú/ngày/đơn vị và SKU/NCC inactive phải chốt trong IMP-002. Không dùng bản sao như chứng từ đã nhận.
5. Trả hàng nhập → kiểm RECEIVED + quyền + lượng đủ điều kiện → chuyển module Trả hàng nhập với ID gốc; không ghi biến động khi chỉ điều hướng. Hợp đồng quantity còn được trả, trả trước đó, quy đổi, công nợ và refund Pending.
6. Xuất toolbar → chọn phiếu hoặc toàn bộ tập lọc → XLSX/CSV → kiểm quyền/phạm vi → tải hoặc báo lỗi. Đề xuất export chi tiết chỉ phiếu hiện tại theo common, loại dropdown và cột/sheet cụ thể Pending; không mặc định cột UI bằng cột file. Giữ mã text, dấu tiếng Việt, chống formula injection, không đổi trạng thái, không tạo phiếu. Không âm thầm xuất toàn bộ nếu selection mất quyền.
7. In chứng từ giữ scope, mẫu và trạng thái được in chờ; in tem mã, nút giá, bánh răng/? không kích hoạt khi Pending. Không cần thao tác trên dữ liệu thật để xác minh.


[Đặc tả](../../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md)
