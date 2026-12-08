# User flows Vận đơn

## Luồng 1 — nguồn hóa đơn
1. Hóa đơn tại shop được ghi nhận: không sinh vận đơn. Phiếu đặt, tab hóa đơn đang lập cũng không sinh vận đơn.
2. Hóa đơn giao hàng được ghi nhận thành công: tạo vận đơn nội bộ liên kết nguồn duy nhất, snapshot thông tin nhận/kiện, mã tự sinh. Trạng thái khởi tạo Chờ xử lý là đề xuất từ ảnh, cần chốt cùng lifecycle.
3. Lỗi hoặc retry: không hiển thị thành công nếu chưa có hợp đồng nhất quán; không nhân bản vận đơn. Biên transaction/outbox và khôi phục lỗi Pending kỹ thuật.
4. Không phát sinh thêm biến động tồn từ thao tác tạo vận đơn; event xuất kho tại Đã lấy hàng (DEL-D54).

## Luồng 2 — danh sách và lọc
1. Mở Vận đơn → Tháng này / hoàn thành toàn thời gian / Tất cả.
2. Chọn ngày, bộ lọc, tìm nhanh hoặc mở tìm kiếm nâng cao → cập nhật danh sách và số lượng từng tab → trở về trang 1 (đề xuất UX).
3. Đổi trang giữ lựa chọn; đổi bộ lọc/tab xóa lựa chọn; đổi tìm kiếm xử lý như đổi bộ lọc (đề xuất UX).
4. Chọn checkbox hoặc không chọn → xuất tập đã chọn hoặc toàn tập lọc hiện tại. Không có dữ liệu: empty state, không tạo file chứa dữ liệu ngoài quyền.
5. Nhấn dòng mở chi tiết; nhấn dòng khác đóng dòng cũ. Lỗi mạng không được báo là không có kết quả; cho phép thử lại (đề xuất UX).

## Luồng 3 — cấu hình hiển thị
Mở popup → Cài đặt cột → chọn ≥1 → Lưu hoặc Bỏ qua. Khôi phục mặc định 8 cột chỉ áp dụng khi Lưu; nếu Bỏ qua, giữ cấu hình đã lưu. Tab Cài đặt tab chưa có hợp đồng, không giả định chức năng hoạt động.

## Luồng 4 — chi tiết và lịch sử
Mở dòng → tab Thông tin → sửa trường được phép (người nhận/địa chỉ/ghi chú/người giao nếu quyền và trạng thái cho phép) → Lưu → kiểm tra dữ liệu và audit. Nếu lỗi giữ nội dung nhập; cạnh tranh cập nhật và version check là đề xuất kỹ thuật. Tab Lịch sử chỉ đọc, phản ánh sự kiện hợp lệ từ nguồn giao hàng chung. Trạng thái chưa chốt: không cho Lưu tùy tiện đổi trạng thái, phí, COD hay kho.

## Luồng 5 — COD và chuyển hoàn (khung, chưa bật posting)
Số dự kiến từ nghĩa vụ còn lại → giao hàng và thu tiền là hai sự kiện độc lập → xác nhận thu hợp lệ → liên kết chứng từ đúng một lần → cập nhật Dashboard theo khoản tiền hàng đủ điều kiện. Nộp tiền nội bộ/đối soát không được tái ghi khoản đã thu. Chưa có hợp đồng cutoff, custody và phân bổ phí. Nếu giao thất bại: trạng thái thử lại/chuyển hoàn theo lifecycle Pending; chỉ ghi nhập lại khi đã xuất, thực nhận đủ điều kiện và không có return event tương ứng đã ghi. Hủy/hoàn tiền không được tự thực hiện theo một nút đổi trạng thái.


[Đặc tả](../../../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md)

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
