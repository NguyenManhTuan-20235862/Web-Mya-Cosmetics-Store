# Luồng Đặt hàng — BOOK-001

1. Mở danh sách → mặc định tháng này/ngày đặt → tìm nhanh hoặc mở nâng cao → áp dụng bộ lọc → phân trang. Không kết quả: hiện empty; lỗi nguồn: không giả dữ liệu.
2. Sao cá nhân → header lọc; chọn nhiều qua trang → xuất các lựa chọn, nếu không có chọn thì xuất tập lọc; đổi điều kiện xóa chọn. Không gộp trước khi chốt.
3. Mở chi tiết A → Thông tin → Lịch sử thanh toán chỉ đọc → mở chứng từ có quyền → quay về; mở B đóng A. Không sửa lịch sử, không sửa trực tiếp trạng thái chưa chốt.
4. Sửa ghi chú nếu có quyền → Lưu → audit và refresh; lỗi không coi là đã lưu. Không ghi tồn kho.
5. + Đặt hàng / Xử lý đơn hàng / Gộp / Hủy / Kết thúc: chờ màn hoặc nghiệp vụ; không bật ghi dữ liệu. Sao chép chuyển sang luồng tạo mới khi được chốt, không sao chép thanh toán.
6. Hợp đồng tương lai: phiếu đặt không giữ hàng/ghi kho. Nhận tiền thật tạo chứng từ liên kết; khi chuyển hóa đơn phân bổ tiền đã thu, không tạo dòng thu trùng. Hóa đơn mới ghi biến động tồn ở sự kiện phù hợp. Không có bước posting kho trong flow đặt hàng.

[Xem đặc tả](../../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md).

## Luồng đã chốt BOOK-002/003 (thay trạng thái chờ ở bước 5–6)
1. + Đặt hàng → tab cam → nhập dữ liệu → kiểm quyền, dòng và tiền → ĐẶT HÀNG → DH Phiếu tạm, chỉ ghi cọc đã nhận; kho không đổi.
2. Xử lý đơn → nạp tab DH → LƯU khi dữ liệu hợp lệ hoặc TẠO HÓA ĐƠN → tab hóa đơn nháp độc lập. Chưa tác động kho, lượng, cọc.
3. Thanh toán → kiểm nguồn và quyền, cap lượng và cọc, ghi nhận một lần → hóa đơn xuất hiện danh sách → in/Cancel không rollback. Bán tại shop đủ lượng → Hoàn thành; giao hàng Pending thời điểm kho/trạng thái.
4. Lỗi: không ghi một phần, không tự tạo thu trùng; giữ dữ liệu. Chưa chốt gộp, hủy/hoàn, Kết thúc, chia hóa đơn; không bật.

[BOOK-002](../../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md) · [BOOK-003](../../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
