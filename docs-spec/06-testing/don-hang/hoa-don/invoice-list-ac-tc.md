# AC/TC — Hóa đơn

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| AC / TC | D liên quan | Given/When | Then (kỳ vọng thiết kế) |
|---|---|---|---|
| AC-INV-001 / TC-INV-001 | 02–03 | Tải danh sách 25 phiếu có ngày tạo khác ngày bán | 20 dòng, mới tạo trước; đổi cỡ trang 10/50/100 |
| AC-INV-002 / TC-INV-002 | 04–05 | Hai tài khoản đánh dấu khác nhau, click sao tiêu đề | Chỉ tập sao của tài khoản đang dùng được lọc |
| AC-INV-003 / TC-INV-003 | 06–07 | Chọn hai trang rồi đổi truy vấn | Giữ ID qua trang; đổi lọc xóa selection; không bulk cancel |
| AC-INV-004 / TC-INV-004 | 08 | Mở hai dòng, click checkbox/sao | Chỉ một detail; điều khiển không mở detail |
| AC-INV-005 / TC-INV-005 | 09,39–42 | Ẩn cột cuối, khôi phục, đổi tài khoản | Ít nhất một cột; 9 mặc định nếu đủ quyền; ba loại bỏ, ba chưa bật |
| AC-INV-006 / TC-INV-006 | 12–13 | Ngày tạo khác ngày bán, chọn kỳ và tùy chỉnh | Lọc theo ngày bán, mặc định tháng này |
| AC-INV-007 / TC-INV-007 | 14–19 | Chọn/bỏ nhóm trạng thái, phiếu trả draft/completed | Mặc định đúng; rỗng không giới hạn; chỉ completed return tính Có trả |
| AC-INV-008 / TC-INV-008 | 20,30–32 | Chọn cha, một lá, đóng không áp dụng rồi áp dụng | Tập lá đúng, indeterminate, chỉ commit khi áp dụng |
| AC-INV-009 / TC-INV-009 | 21,28 | Mở sidebar | Không có filter Đối tác/Kênh bán |
| AC-INV-010 / TC-INV-010 | 22–23 | Mở bộ lọc thời gian giao/khu vực | Toàn thời gian; dữ liệu nguồn chính xác (blocked khi nguồn chưa chốt) |
| AC-INV-011 / TC-INV-011 | 24 | Phiếu dùng phương thức khác nhau | Khớp phương thức thực tế; case nhiều phương thức pending |
| AC-INV-012 / TC-INV-012 | 25–26 | Nhân viên inactive và người tạo khác người bán | Hai lọc độc lập, inactive có nhãn |
| AC-INV-013 / TC-INV-013 | 27 | Hóa đơn dùng bảng giá hết hiệu lực | Tìm được bảng lịch sử |
| AC-INV-014 / TC-INV-014 | 29 | Mở loại thu khác | Ba loại đúng; chưa nghiệm thu công thức |
| AC-INV-015 / TC-INV-015 | 34–38 | Tìm không dấu, nhiều trường, thu gọn | AND/OR đúng; không nhân bản hóa đơn; giữ điều kiện |
| AC-INV-016 / TC-INV-016 | 06,43 | Chọn các phiếu qua trang và xuất | Chỉ xuất tập chọn; không chọn dùng tập lọc là đề xuất common; menu/template blocked |
| AC-INV-017 / TC-INV-017 | 43 | Có phiếu hủy, nhiều trang | Hàng tổng không tính phiếu hủy, không giới hạn trang; công thức cụ thể blocked |
| AC-INV-018 / TC-INV-018 | 44–47 | Tài khoản đủ và thiếu quyền, gọi API trực tiếp | Chỉ 2 tab Thông tin/Lịch sử giao hàng, không hiện hai tab tài chính; API không trả dữ liệu trái quyền |
| AC-INV-019 / TC-INV-019 | 48–49 | Click link khách/SKU; thử sửa người tạo | Đúng đối tượng nếu có quyền, người tạo bất biến |
| AC-INV-020 / TC-INV-020 | 50–51 | Đổi bảng giá nguồn và mở hóa đơn cũ | Giá cũ không tự đổi; sửa ngày/người bán blocked |
| AC-INV-021 / TC-INV-021 | 52–53 | Mở khối giao và lịch sử | Có collapse, lịch sử chỉ đọc; chi tiết mở rộng blocked |
| AC-INV-022 / TC-INV-022 | 54–57 | Thử hủy/sửa/lưu, sao chép | Chặn hành vi chưa chốt; bản sao không mang mã/thanh toán/vận đơn |
| AC-INV-023 / TC-INV-023 | 58–60 | Mở action trả/in/QR | Nguồn hóa đơn bắt buộc khi trả; cap/mẫu/QR blocked |
| AC-INV-024 / TC-INV-024 | 10–11 | Kiểm tra toolbar và + Tạo mới | Không tự thực hiện nghiệp vụ Pending |
| AC-INV-025 / TC-INV-025 | 43,51 | Ví dụ 750k tiền hàng +30k ship, chưa thu | Khách cần trả 780k không đồng nhất doanh thu; nguồn ghi nhận theo BR-REV |
| AC-INV-026 / TC-INV-026 | 47,57 | Thu hồi quyền và dữ liệu trả chậm/lỗi | Không lộ trường cấm, không ghi sai; audit và retry cần thiết kế |

Chưa chạy ứng dụng. [Nguồn chuẩn](../../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
