# Chặng 85: Kiểm tra nguồn lịch sử giao dịch và công nợ Khách hàng

**Kết luận: Đã đối chiếu nguồn. Chức năng lịch sử và công nợ vẫn mở, chưa đủ nguồn để triển khai.** Không trả mảng rỗng hay số dư 0 thay cho dữ liệu chưa biết. Không bật tab/nút thu nợ, điều chỉnh, lịch sử hoặc cột tổng bán trên trang thật.

| Nguồn | Bằng chứng và giới hạn |
| --- | --- |
| Hồ sơ Khách hàng | Migration 041 có UUID bất biến; điện thoại dùng chung là hợp lệ. Không nối chứng từ cũ bằng số điện thoại, tên hoặc mã có thể đổi. |
| Hóa đơn và trả hàng bán | Migration 022 có `sales_pos_invoices` và `sales_pos_returns`, nhưng hóa đơn không gắn UUID khách. Trả bán nối hóa đơn gốc, không có thêm căn cứ để xác định khách. Luồng ghi POS hiện chỉ được kích hoạt với cờ thử và DB local hậu tố `_test` tại `bootstrap/app.ts`. |
| Phiếu đặt | Migration 021 chưa gắn UUID khách. Phiếu đặt không được tính như hóa đơn hay doanh thu. |
| Sổ quỹ và công nợ | Phiếu thu/chi POS trong migration 022 nối hóa đơn hoặc phiếu trả và chỉ dành cho tiền mặt đã thanh toán. Không có sổ công nợ khách, khoản phải thu hay phân bổ thanh toán theo hóa đơn. Không suy ra nợ từ tiền mặt hoặc từ công nợ nhà cung cấp. |
| COD và địa chỉ | Chưa có nguồn COD đủ điều kiện để hiện số đã thu hoặc số còn nợ theo khách. Địa chỉ chứng từ phải là snapshot, không dùng địa chỉ hồ sơ đang chỉnh sửa để in chứng từ cũ. |

## Mốc để mở lại

1. Luồng hóa đơn/bán/giao thực ghi UUID khách có căn cứ; khách lẻ không là hồ sơ. Phiếu trả tham chiếu hóa đơn nguồn. Khi chọn khách mới trên chứng từ, kiểm trạng thái hoạt động tại máy chủ; lịch sử cũ vẫn truy cập theo quyền.
2. Hóa đơn đã chốt và phiếu trả hợp lệ là nguồn lịch sử và tổng bán trừ trả. Phí giao hàng thu hộ không được tính vào tổng bán. Phiếu đặt, chứng từ nháp/hủy và khoản thu nợ không tính như doanh thu.
3. Công nợ theo [ADR 0013](../../adr/0013-payment-and-cod.md): sổ có dấu, mỗi sự kiện tham chiếu nguồn; thu tiền thật tạo PT trong Sổ quỹ và chỉ phân bổ vào hóa đơn còn nợ, không vượt số còn lại. Giao dịch nguyên tử, chống ghi lặp, không tự tạo phiếu từ số dư suy đoán.
4. Kiểm quyền chứng từ, dữ liệu nhạy cảm và quyền xem công nợ riêng trước API/UI hoặc export. Đối soát riêng số dư đầu kỳ và liên kết lịch sử; không chuyển dữ liệu thật trong cụm này.

Phụ thuộc còn mở: BE-13/FE-11 phần lịch sử và công nợ, nghiệp vụ hóa đơn/trả bán/thu nợ và UAT chủ shop. Không đóng toàn bộ task chỉ vì danh mục đã chạy.
