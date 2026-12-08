# Acceptance criteria / Test cases — BOOK-001

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


30 cặp kịch bản đặc tả, chưa thực thi. Gate Phụ thuộc không nghiệm thu cho đến khi nguồn tương ứng chốt; Gate Đặc tả không đồng nghĩa đã pass.

| AC / TC | Kịch bản | Given / When | Then | Gate |
|---|---|---|---|---|
| AC-BOOK-01 / TC-BOOK-01 | Danh sách mặc định | Có các phiếu ngày khác nhau; mở màn | Tháng này theo ngày đặt, mới tạo trước, 20 dòng. | Đặc tả |
| AC-BOOK-02 / TC-BOOK-02 | Phân trang | Chọn 10/50/100 | Đổi kích thước, không nhân bản bản ghi. | Đặc tả |
| AC-BOOK-03 / TC-BOOK-03 | Sao cá nhân | A đánh dấu, B mở cùng phiếu | Chỉ A thấy sao của mình; header lọc đúng. | Đặc tả |
| AC-BOOK-04 / TC-BOOK-04 | Selection | Chọn trang 1 rồi trang 2, đổi lọc | Giữ qua trang, reset khi đổi lọc. | Đặc tả |
| AC-BOOK-05 / TC-BOOK-05 | Inline | Mở phiếu A rồi B | A đóng; B mở, không đổi selection. | Đặc tả |
| AC-BOOK-06 / TC-BOOK-06 | Cột | Ẩn cột đến khi còn 1, khôi phục | Không ẩn cột cuối, phục hồi 7 mặc định, không có 2 cột loại. | Đặc tả |
| AC-BOOK-07 / TC-BOOK-07 | Lọc trạng thái | Chọn nhiều rồi bỏ tất cả | OR trong nhóm; bỏ hết không giới hạn; danh mục đầy đủ còn blocked. | Phụ thuộc |
| AC-BOOK-08 / TC-BOOK-08 | Lọc ngày | Ngày tạo khác ngày đặt | Lọc theo ngày đặt, không lấy ngày tạo. | Đặc tả |
| AC-BOOK-09 / TC-BOOK-09 | Nhân viên | Nhân viên nghỉ có phiếu lịch sử | Vẫn lọc được, có nhãn; hai trường độc lập. | Đặc tả |
| AC-BOOK-10 / TC-BOOK-10 | Thanh toán | Có chứng từ tiền mặt và chuyển khoản | Chỉ lọc phương thức thực tế; phân loại nguồn chờ tích hợp. | Phụ thuộc |
| AC-BOOK-11 / TC-BOOK-11 | Tìm nhanh | Nhập một phần mã | Trả đúng phiếu theo mã. | Đặc tả |
| AC-BOOK-12 / TC-BOOK-12 | Tìm nâng cao | Điền tên hàng và khách có/không dấu | AND giữa hai trường; phiếu chỉ xuất hiện một lần. | Đặc tả |
| AC-BOOK-13 / TC-BOOK-13 | Thu gọn | Điền ghi chú nâng cao rồi thu gọn | Điều kiện được giữ, tìm đúng. | Đặc tả |
| AC-BOOK-14 / TC-BOOK-14 | Empty/error | Không có kết quả hoặc API lỗi | Phân biệt rỗng và lỗi; không hiện dữ liệu giả. | Đặc tả |
| AC-BOOK-15 / TC-BOOK-15 | Chi tiết | Mở phiếu có lịch sử | Đúng hai tab của Đặt hàng; không có chi nhánh/kênh. | Đặc tả |
| AC-BOOK-16 / TC-BOOK-16 | Quyền | Người không quyền gọi API xem/sửa/xuất | Bị từ chối, không lộ dữ liệu; RBAC chi tiết Pending. | Phụ thuộc |
| AC-BOOK-17 / TC-BOOK-17 | Ghi chú | Sửa bởi người có quyền | Chỉ trường được phép thay đổi, audit; không đổi kho. | Đặc tả |
| AC-BOOK-18 / TC-BOOK-18 | Giá lịch sử | Bảng giá thay đổi sau phiếu | Giá snapshot không tự đổi. | Đặc tả |
| AC-BOOK-19 / TC-BOOK-19 | Tổng mẫu | 2×68000 và 3×67000; giảm 10% | 337000; giảm 33700; phải trả 303300. | Đặc tả |
| AC-BOOK-20 / TC-BOOK-20 | Trạng thái độc lập | Phiếu tạm có tiền thực nhận đủ | Không tự đổi Hoàn thành. | Đặc tả |
| AC-BOOK-21 / TC-BOOK-21 | Lịch sử thanh toán | Có phiếu thu liên kết | Hiện mã, thời gian, người tạo, phương thức, trạng thái, tiền; chỉ đọc. | Đặc tả |
| AC-BOOK-22 / TC-BOOK-22 | Không biến động tồn | Tồn 100, đặt 20; sửa 30 | Tồn 100, giá vốn/giá trị/thẻ kho không thay đổi. | Đặc tả |
| AC-BOOK-23 / TC-BOOK-23 | Không giữ hàng | Tồn 92, KH đặt 12 | Có thể bán 92, không phải 80; thiếu nguồn KH đặt vẫn không trừ. | Đặc tả |
| AC-BOOK-24 / TC-BOOK-24 | Vượt tồn | Tồn 5, đặt 10 | Cảnh báo; đơn đặt không trừ tồn; không suy ra hóa đơn được post. | Đặc tả |
| AC-BOOK-25 / TC-BOOK-25 | Đặt trước | Nhận đủ hoặc một phần cọc | Chứng từ khi xác nhận thực nhận, không doanh thu chỉ từ phiếu; tích hợp blocked. | Phụ thuộc |
| AC-BOOK-26 / TC-BOOK-26 | Chuyển cọc | Phiếu đặt đã nhận 303300, chuyển sang hóa đơn | Không tạo phiếu thu trùng, chỉ phân bổ đủ điều kiện một lần; BOOK-003/Sổ quỹ blocked. | Phụ thuộc |
| AC-BOOK-27 / TC-BOOK-27 | Thao tác hoãn | Gộp, hủy có tiền, kết thúc chưa chốt | Không bật ghi dữ liệu; không điều chỉnh tồn. | Phụ thuộc |
| AC-BOOK-28 / TC-BOOK-28 | Sao chép | Phiếu có thanh toán | Bản mới giữ hàng/khách, không sao chép chứng từ; BOOK-002 blocked. | Phụ thuộc |
| AC-BOOK-29 / TC-BOOK-29 | Xuất | Có và không có dòng được chọn | Xuất theo lựa chọn hoặc toàn bộ tập lọc, kiểm quyền. | Đặc tả |
| AC-BOOK-30 / TC-BOOK-30 | In | Bấm in khi chưa có mẫu | Mẫu Pending, không làm phát sinh tài chính. | Phụ thuộc |

[Xem đặc tả](../../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md).

## BOOK-002/003 — AC/TC bổ sung (24 cặp; chưa chạy)

Mỗi dòng là một AC và một TC kịch bản tương ứng. Các trường hợp Pending kiểm tra không bật hành vi, không coi là nghiệp vụ đã hoàn tất.

| AC / TC | D | Given/When (tiền điều kiện và thao tác) | Then (kết quả mong đợi) |
|---|---|---|---|
| AC-BOOK-31 / TC-BOOK-31 | 64–67 | Mở + Đặt hàng và 2 tab hóa đơn/đặt, thay dữ liệu mỗi tab | Tab cam; nút ĐẶT HÀNG; dữ liệu độc lập; 3 mode yêu cầu, không đối tác/kênh bán |
| AC-BOOK-32 / TC-BOOK-32 | 68–71 | F3 mã/tên/barcode, F4 khách; tách SKU hai giá, đổi bảng giá, giảm VND/% | Tìm dùng chung; giá và dòng độc lập; đổi bảng giá theo quyền/hiệu lực, tổng đúng |
| AC-BOOK-33 / TC-BOOK-33 | 72–76 | Mở với nhân viên hiện tại, chọn người hoạt động, để trống ngày giao, nhập ghi chú | Người nhận mặc định đúng; người tạo bất biến; ghi chú theo dòng/phiếu; không bắt buộc ngày giao |
| AC-BOOK-34 / TC-BOOK-34 | 77–78 | Khách lẻ đặt tại shop, sau đó chọn giao không có người nhận; thử phiếu rỗng | Khách lẻ hợp lệ; giao thiếu người nhận hoặc không có dòng hợp lệ bị chặn |
| AC-BOOK-35 / TC-BOOK-35 | 79–81 | Lưu đơn 20 SKU khi tồn 10; gửi lặp | Cảnh báo vượt tồn, mã DH một lần, Phiếu tạm; tồn vẫn 10, không giữ hàng |
| AC-BOOK-36 / TC-BOOK-36 | 82–83,86 | Lưu ba đơn giá trị 303.300 với P=0,100.000,303.300 | Còn 303.300,203.300,0; trạng thái Phiếu tạm độc lập thanh toán |
| AC-BOOK-37 / TC-BOOK-37 | 84–85 | Tiền mặt đưa 350.000 trả đủ đơn 303.300 | Tiền thừa 46.700, chỉ thực thu 303.300 |
| AC-BOOK-38 / TC-BOOK-38 | 86–87 | Nhập khoản giữ vượt giá trị hoặc chuyển khoản vượt mức | Không ghi thu vượt; không tự ghi công nợ; xử lý dư Pending |
| AC-BOOK-39 / TC-BOOK-39 | 88–90 | Nhập số tiền nhưng chưa xác nhận; sau đó xác nhận một lần | Chưa xác nhận không phiếu thu; khi xác nhận có chứng từ hợp lệ; chưa doanh thu |
| AC-BOOK-40 / TC-BOOK-40 | 91–92 | Tiền mặt không tài khoản bank; thử sửa lịch sử thu | Không bắt buộc bank; lịch sử không sửa trực tiếp; hoàn/điều chỉnh Pending |
| AC-BOOK-41 / TC-BOOK-41 | 93–96 | Mở Xử lý đơn sau khi bảng giá thay đổi, nhấn LƯU | Đúng mã và dữ liệu đã lưu, giữ giá; không hóa đơn/kho |
| AC-BOOK-42 / TC-BOOK-42 | 97–98 | Sửa đơn có cọc 100.000: tổng mới 90.000 rồi 120.000 | Chặn 90.000; 120.000 có thể lưu nếu đủ quyền/hợp lệ; cọc không đổi |
| AC-BOOK-43 / TC-BOOK-43 | 99–100 | Đổi khách đơn chưa có giao dịch rồi thử đơn đã có tiền hoặc hóa đơn | Chỉ trường hợp đầu trong phạm vi; phần đã chuyển bất biến |
| AC-BOOK-44 / TC-BOOK-44 | 101–103 | Bấm TẠO HÓA ĐƠN | Thêm tab mới giữ tab DH; đúng dòng nguồn và dữ liệu snapshot |
| AC-BOOK-45 / TC-BOOK-45 | 104–106 | Đơn 303.300 đã trả 303.300 rồi tạo hóa đơn | Còn thu 0, không thu lại 303.300; phân bổ không quá số tiền khả dụng |
| AC-BOOK-46 / TC-BOOK-46 | 104–106 | Đơn 303.300 đã trả 100.000, thu thêm 203.300 | Lũy kế 303.300; đúng một khoản thu mới nếu thực nhận; không thu trùng cọc |
| AC-BOOK-47 / TC-BOOK-47 | 107–108 | Mở hóa đơn nháp rồi đóng trước thanh toán | Kho, lượng xử lý, cọc, nguồn không đổi |
| AC-BOOK-48 / TC-BOOK-48 | 109–110 | Thử vượt lượng nguồn hoặc chỉ chuyển một phần | Chặn vượt và không bật xử lý từng phần; toàn bộ lượng chưa xử lý mới hợp lệ |
| AC-BOOK-49 / TC-BOOK-49 | 111–112 | Thanh toán đủ đơn tại shop; gửi hai lần hoặc hai tab cùng nguồn | Một hóa đơn hợp lệ, lượng/cọc không tiêu thụ trùng; hoàn thành nguồn nếu xử lý đủ; kho theo hóa đơn |
| AC-BOOK-50 / TC-BOOK-50 | 111–112 | Chuyển giao hàng khi chưa chốt sự kiện xuất kho | Không tự xuất kho ở nháp; nghiệp vụ posting/trạng thái cần hợp đồng giao hàng |
| AC-BOOK-51 / TC-BOOK-51 | 113–114 | Thanh toán thành công, Cancel in; thử lỗi in | Hóa đơn vẫn tồn tại, không lặp tài chính; in lại được |
| AC-BOOK-52 / TC-BOOK-52 | 115 | Người thiếu quyền tạo/nhận tiền/xử lý/tạo hóa đơn gọi UI và API | Từ chối hành vi thiếu quyền, không ghi dữ liệu; matrix cụ thể Pending |
| AC-BOOK-53 / TC-BOOK-53 | 88,104–105,112 | Giả lập lỗi giữa việc ghi invoice và phân bổ/ghi kho sự kiện tương ứng | Không trạng thái ghi nửa chừng; retry không trùng; cần nghiệm thu kỹ thuật |
| AC-BOOK-54 / TC-BOOK-54 | 90,104–106 | Cọc nhận kỳ trước, hóa đơn kỳ sau, có phí giao | Không tính doanh thu order-only hoặc hai lần; chi tiết kỳ/phân bổ chưa chốt, không phát hành tính năng thiếu nguồn |

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
