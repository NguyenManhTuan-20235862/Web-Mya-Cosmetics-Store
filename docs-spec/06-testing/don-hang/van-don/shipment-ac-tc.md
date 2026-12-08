# Acceptance Criteria và Test Cases Vận đơn

38 cặp đặc tả, chưa thực thi trên ứng dụng; mọi hành vi có dependency vẫn Pending.

| AC/TC | Trace SHIP-D | Kịch bản | Given | When | Then (kết quả mong đợi) |
|---|---|---|---|---|---|
| AC-SHIP-01 / TC-SHIP-01 | 01–07 | Ghi nhận hóa đơn giao hàng hợp lệ | Hóa đơn đã ghi nhận thành công | Kiểm tra nguồn vận đơn | Có đúng một vận đơn nội bộ liên kết, mã duy nhất; chưa suy diễn mốc xuất kho |
| AC-SHIP-02 / TC-SHIP-02 | 04–07 | Ghi nhận tại shop hoặc phiếu đặt | Một hóa đơn tại shop và một phiếu đặt | Ghi nhận từng chứng từ | Không có vận đơn giao đi |
| AC-SHIP-03 / TC-SHIP-03 | 04–07 | Chống tạo trùng | Nguồn hóa đơn giao hàng đã có vận đơn | Retry cùng sự kiện | Không sinh vận đơn thứ hai; kiểm thử tích hợp Pending |
| AC-SHIP-04 / TC-SHIP-04 | 08–09 | Sắp xếp và phân trang | 25 vận đơn có ngày tạo khác nhau | Mở mặc định và chuyển trang | 20 dòng mới nhất, 5 dòng trang hai; tùy chọn 10/20/50/100 |
| AC-SHIP-05 / TC-SHIP-05 | 10–11 | Chọn nhiều | Danh sách nhiều trang | Chọn ở trang 1 rồi trang 2 | Giữ lựa chọn cả hai trang |
| AC-SHIP-06 / TC-SHIP-06 | 11 | Đổi bộ lọc/tab | Có dòng đang chọn | Đổi tab hoặc bộ lọc | Selection rỗng |
| AC-SHIP-07 / TC-SHIP-07 | 12 | Inline | Hai vận đơn A và B | Mở A rồi B | Chỉ B mở |
| AC-SHIP-08 / TC-SHIP-08 | 13 | Empty | Không có kết quả phù hợp | Áp dụng bộ lọc | Thông báo không tìm thấy, số lượng 0 |
| AC-SHIP-09 / TC-SHIP-09 | 14 | Export có chọn | A và B được chọn, C không chọn | Xuất Excel/CSV | Chỉ A và B, không vượt quyền; format chi tiết Pending |
| AC-SHIP-10 / TC-SHIP-10 | 14 | Export không chọn | 25 kết quả lọc qua 2 trang | Xuất không chọn dòng | Toàn bộ 25 bản ghi hợp lệ, không chỉ trang hiện tại |
| AC-SHIP-11 / TC-SHIP-11 | 15–17 | Ngày mặc định | Dữ liệu nhiều tháng | Mở màn hình | Ngày tạo tháng này, hoàn thành toàn thời gian |
| AC-SHIP-12 / TC-SHIP-12 | 17 | Ngày tùy chỉnh | Bản ghi trước, trong và sau khoảng | Lọc ngày tạo | Chỉ bản ghi trong khoảng theo bộ lọc chung |
| AC-SHIP-13 / TC-SHIP-13 | 18–20,28 | Checkbox | Dữ liệu có cả hai giá trị trong từng nhóm | Không chọn checkbox, sau đó chọn COD có | Không giới hạn khi rỗng; chỉ vận đơn có COD khi chọn; nguồn in/phí Pending |
| AC-SHIP-14 / TC-SHIP-14 | 21–22 | Lọc người tạo | Có nhân viên cũ và mới | Chọn cả hai | Kết quả hợp nhất, nhân viên cũ vẫn có mặt |
| AC-SHIP-15 / TC-SHIP-15 | 23 | Khu vực | Địa chỉ nhận khác vùng | Chọn vùng | Khớp vùng của người nhận, không dựa địa chỉ hồ sơ đã sửa |
| AC-SHIP-16 / TC-SHIP-16 | 03,24–27 | Scope lọc | Mở sidebar | Quan sát bộ lọc | Không chi nhánh/đối tác/khai giá/đối soát nhanh; nội bộ pending không kích hoạt |
| AC-SHIP-17 / TC-SHIP-17 | 29–32 | Tìm nhanh và nâng cao | Vận đơn có mã và tên có dấu | Tìm mã; tìm tên không dấu và mã hóa đơn | Khớp theo quy tắc chung; AND giữa trường |
| AC-SHIP-18 / TC-SHIP-18 | 33–35 | Tab và đếm | Kết quả có 25 bản ghi thuộc nhiều trạng thái | Đổi trang và tab | Số đếm không thay vì phân trang, Tất cả mặc định; Khác có hợp đồng Pending |
| AC-SHIP-19 / TC-SHIP-19 | 38–39 | Danh mục cột | Tài khoản mới | Mở cài đặt | 15 cột, 8 mặc định; hai tab, tab settings Pending |
| AC-SHIP-20 / TC-SHIP-20 | 40–43 | Cấu hình độc lập | Hai tài khoản A/B | A sửa, Lưu; B mở; A thử Bỏ qua | Chỉ A đổi, B giữ, Bỏ qua không ghi |
| AC-SHIP-21 / TC-SHIP-21 | 41 | Tối thiểu | Còn một cột được chọn | Bỏ chọn cột cuối | Không cho lưu cấu hình 0 cột |
| AC-SHIP-22 / TC-SHIP-22 | 43 | Khôi phục | Cấu hình khác mặc định | Khôi phục rồi Lưu | 8 cột mặc định |
| AC-SHIP-23 / TC-SHIP-23 | 45–48 | Snapshot người nhận | Hóa đơn có người nhận và địa chỉ | Mở và sửa địa chỉ nếu đủ quyền | Dữ liệu vận đơn thay đổi, hồ sơ khách không đổi; field/state gate Pending |
| AC-SHIP-24 / TC-SHIP-24 | 49–52 | Liên kết và readonly | Hóa đơn và khách có ID | Mở link, thử sửa giá từ vận đơn | Mở khi có quyền; không sửa hàng/giá/ghi chú hóa đơn |
| AC-SHIP-25 / TC-SHIP-25 | 53–56 | Dữ liệu bất biến | Vận đơn đã tạo có kiện hàng | Mở và thử sửa mã/ngày/người tạo | Mã/ngày/người tạo bất biến; kiện từ nguồn |
| AC-SHIP-26 / TC-SHIP-26 | 57–60 | Nội bộ | Có nhân viên giao đủ điều kiện | Quan sát và chọn nhân viên | Không hãng/dịch vụ/TL quy đổi; nhân viên nội bộ, exact eligibility Pending |
| AC-SHIP-27 / TC-SHIP-27 | 61,83 | Lưu và audit | Có và không có quyền sửa | Thử lưu ghi chú và trường cấm | Chỉ thay đổi hợp lệ có audit; từ chối sửa trái quyền |
| AC-SHIP-28 / TC-SHIP-28 | 62–63 | In | Vận đơn chưa in | Mở dialog rồi hủy | Không tự đánh dấu Đã in, không đổi kho/tài chính; mẫu Pending |
| AC-SHIP-29 / TC-SHIP-29 | 64–65 | COD và trả trước | Giả định nghĩa vụ 429000 đã trả 100000 | Tính số dự kiến theo ví dụ | 329000, không thu trùng; công thức tổng quát Pending |
| AC-SHIP-30 / TC-SHIP-30 | 66,70 | Giao thành công | Có COD chưa xác nhận thu | Nhận sự kiện giao thành công | Không tự tạo phiếu thu hoặc xác nhận tiền |
| AC-SHIP-31 / TC-SHIP-31 | 71–72 | Thu thực tế | Sự kiện thu hợp lệ được gửi lại | Xử lý hai lần cùng ID | Một ghi nhận cho sự kiện; không double revenue; integration Pending |
| AC-SHIP-32 / TC-SHIP-32 | 67–69 | Phí giao | Có phí thu hộ | Kiểm tra dữ liệu và doanh thu | Tách phí khỏi hàng, loại phí thu hộ khỏi doanh thu, không phí đối tác |
| AC-SHIP-33 / TC-SHIP-33 | 73–74 | Tạo và sửa metadata | Tồn 100 | Tạo và sửa ghi chú vận đơn | Tồn 100, không tạo movement; mốc xuất riêng Pending |
| AC-SHIP-34 / TC-SHIP-34 | 75–76 | Chuyển hoàn | Lượng đã xuất 5, đã nhận đủ điều kiện 3 | Áp dụng sự kiện nhận hợp lệ và retry | Chỉ có thể hoàn 3 một lần, không cộng trùng RET; triển khai Pending |
| AC-SHIP-35 / TC-SHIP-35 | 75 | Chưa xuất hoặc chưa nhận | Không có event xuất hoặc nhận | Thử nhập lại theo vận đơn | Không nhập lại kho |
| AC-SHIP-36 / TC-SHIP-36 | 77 | Hủy | Vận đơn đang giao | Thử thao tác hủy khi chưa chốt | Không thực thi hủy/posting chưa được duyệt |
| AC-SHIP-37 / TC-SHIP-37 | 78–82 | Lịch sử | Sự kiện chuyển trạng thái hợp lệ từ nguồn chung | Xem lịch sử ở các màn và thử sửa | Cùng trạng thái nguồn, lịch sử actor/time/state/note bất biến; mapping Pending |
| AC-SHIP-38 / TC-SHIP-38 | 83 | Phân quyền | Tài khoản chỉ xem | Thử sửa/thu COD/export trái quyền | Không cho thao tác chưa được cấp quyền; ma trận Pending |

[Đặc tả](../../../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md)

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
