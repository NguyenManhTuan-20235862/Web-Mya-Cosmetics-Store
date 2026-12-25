# SCR-ORD-SHIP-001 — Vận đơn

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0.1 giới hạn · 04/12/2026  
**Phạm vi:** Đơn hàng → Vận đơn · 10 ảnh · 83/83 quyết định xác nhận (bao gồm quyết định hoãn).  
**Nguồn:** 10 ảnh người dùng và câu trả lời “Đồng ý cả 83 đề xuất.” Không phải đặc tả KiotViet được kiểm thử thực tế. Không production-ready.

## 1. Mục tiêu và biên phạm vi
Quản lý vận đơn tự giao của Mya Cosmetics, một cửa hàng/một kho. Vận đơn là chứng từ vận chuyển liên kết hóa đơn giao hàng; không phải hóa đơn mới, phiếu đặt hay giao dịch kho. Không tích hợp hãng vận chuyển, khai giá/bảo hiểm, trọng lượng quy đổi, đối soát nhanh, phí trả đối tác, dịch vụ hoặc selector chi nhánh. Giữ COD và phí giao hàng nội bộ. Không có nút tạo vận đơn độc lập trong ảnh; tạo tự động từ hóa đơn giao hàng là yêu cầu đã duyệt. Không bổ sung nút xóa/hủy hàng loạt.

## 2. Bằng chứng tham chiếu
| Ảnh | Nội dung quan sát | Giới hạn bằng chứng |
|---|---|---|
| 01 | Toàn cảnh, tab trạng thái, danh sách trống; 5 cột nhìn thấy, không có nút tạo | Không xác nhận số cột toàn bộ, hành vi sinh mã hoặc cách đếm |
| 02 | 5 trường tìm kiếm, nút Tìm kiếm | Không thấy nút mở rộng; mã đối soát ngoài scope hiện tại |
| 03 | Popup 2 tab, 21 cột, 8 checkbox bật | Chỉ quan sát tab Cài đặt cột; chưa có ảnh Cài đặt tab |
| 04 | Chi nhánh, thời gian tạo, in, bên trả phí, hoàn thành | Chi nhánh sẽ bỏ |
| 05 | Hoàn thành, đối soát, đối soát nhanh, khai giá, COD | Đối soát/khai giá không suy ra hợp đồng nghiệp vụ |
| 06 | COD, đối tác, người tạo, khu vực | Đối tác bị loại khỏi scope |
| 07 | Dropdown chi nhánh | Một chi nhánh quan sát; không triển khai selector |
| 08 | Inline thông tin nhận, hóa đơn, vận chuyển; mã vận đơn trống | Mã nội bộ tự sinh là thiết kế đã duyệt, không phải hành vi quan sát |
| 09 | Vận chuyển, số kiện, khối lượng, COD, Lưu/In | Hóa đơn 399.000 và COD 429.000; không xác minh nguồn chênh 30.000 |
| 10 | Lịch sử: thời gian, đối tác, người tạo, trạng thái Chờ xử lý | Chưa thấy chuyển trạng thái thật |

## 3. Bố cục, danh sách và trạng thái giao diện
- Thanh tiêu đề Vận đơn; tìm nhanh theo mã, icon tìm nâng cao, Xuất file, Cài đặt hiển thị. Không có nút sao như Hóa đơn; không tự bổ sung.
- Sidebar các nhóm lọc có thể thu gọn theo ảnh; hành vi đóng/mở/lưu preference chưa được duyệt riêng. Danh sách tab trạng thái, checkbox, cột theo tài khoản, phân trang. Dòng hiện tại mở chi tiết inline, chỉ một dòng.
- Sắp mặc định thời gian tạo giảm dần, 20 dòng; tùy chọn 10/20/50/100. Không suy ra sorting đa cột từ ký hiệu 1 trong ảnh. Đề xuất khóa thứ tự phụ bằng ID ổn định để không lặp dòng khi phân trang; cần nghiệm thu kỹ thuật.
- Chọn tất cả ở tiêu đề đề xuất chỉ trang hiện tại; giữ các lựa chọn qua trang, xóa khi đổi bộ lọc/tab. Phạm vi chọn tất cả vượt trang và cơ chế giữ selection khi refresh là UX chưa xác nhận. Không hỗ trợ bulk cancel hoặc ghi tài chính.
- Empty state “Không tìm thấy kết quả / Hãy thử từ khóa khác hoặc đổi bộ lọc”; loading/error/permission-denied phân biệt với empty (đề xuất UI). Tổng số vận đơn và trang cập nhật theo kết quả; không có hàng tổng tài chính quan sát.

## 4. Bộ lọc và tìm kiếm
| Nhóm | Mặc định / dữ liệu | Quy tắc |
|---|---|---|
| Thời gian tạo | Tháng này | Dùng ngày tạo, FT-COMMON-001, khoảng tùy chỉnh |
| Thời gian hoàn thành | Toàn thời gian | Không hạn chế theo mặc định; khi chọn khoảng, chỉ bản ghi có mốc hợp lệ; định nghĩa mốc Pending |
| Trạng thái in | Không chọn | Đã in/Chưa in, nguồn xác nhận Pending; không fake đã in |
| Bên trả phí | Không chọn | Người nhận/Người gửi; công thức phí Pending |
| COD | Không chọn | Có/Không thu hộ theo cờ nghiệp vụ; không suy ra từ số đã thu |
| Người tạo vận đơn | Không chọn | Multiselect, gồm nhân viên lịch sử ngừng hoạt động có nhãn |
| Khu vực giao hàng | Không chọn | Dựa trên snapshot địa chỉ người nhận, nguồn chung Khách hàng |
| Đối soát nội bộ | Pending | Không kích hoạt filter trước hợp đồng đối soát |
| Chi nhánh, đối tác, khai giá, đối soát nhanh | Ngoài phạm vi | Không hiển thị |

Tìm nhanh theo mã vận đơn; popup nâng cao: mã vận đơn; tên hoặc điện thoại người nhận; mã hóa đơn; ghi chú giao hàng. Mã đối soát Pending. Kế thừa tìm gần đúng, không phân biệt hoa thường/dấu tiếng Việt, OR trong thuộc tính một trường, AND giữa các trường và giữa các nhóm lọc. Checkbox nhiều lựa chọn OR trong nhóm, rỗng không giới hạn. Nút Tìm kiếm áp dụng điều kiện. Không phát tán dữ liệu nhận hàng qua kết quả ngoài phạm vi quyền.

## 5. Tab trạng thái
Quan sát: Tất cả, Chờ xử lý, Đang lấy hàng, Đang giao hàng, Chờ giao lại, Giao thành công, Chờ chuyển hoàn, Đã chuyển hoàn, Khác. Tất cả mặc định. Số trên mỗi tab tính theo bộ lọc/từ khóa hiện hành ngoài tab đang chọn, không phụ thuộc trang. Tab Khác chứa các trạng thái chưa hiện trực tiếp; danh sách chính xác Pending. Một nguồn trạng thái giao dùng chung giữa Vận đơn, Hóa đơn và Quản lý giao hàng. Không sao chép thành ba state độc lập. Trạng thái hóa đơn và trạng thái giao là hai khái niệm; mapping Pending.

Sơ đồ đề xuất, **chưa xác nhận chuyển trạng thái**: Chờ xử lý → Đang lấy hàng → Đang giao hàng → Giao thành công hoặc Chờ giao lại hoặc Chờ chuyển hoàn → Đang chuyển hoàn → Đã chuyển hoàn. Chờ giao lại có thể quay về Đang giao hàng. Trạng thái hủy, nhánh và điều kiện chuyển, tác động kho/tài chính, ý nghĩa thời gian giao/hoàn thành chưa chốt; không bật thao tác chuyển trạng thái có tác động khi chưa có hợp đồng. 

## 6. Cài đặt hiển thị
Popup gồm Cài đặt cột và Cài đặt tab, tab cột có 2 nhóm. Ảnh 3 có 21 cột với 8 bật; ảnh 1 chỉ thấy 5 cột, không suy diễn thiết lập ảnh 1 trùng ảnh 3. Phạm vi đã duyệt 15 cột dưới đây; 8 mặc định.
| Nhóm | Cột | Mặc định |
|---|---|---|
| Chung | Mã vận đơn | Có |
| Chung | Thời gian hoàn thành | Không |
| Chung | Ghi chú trạng thái giao | Không |
| Chung | Hóa đơn | Có |
| Chung | Trạng thái giao | Có |
| Chung | Trạng thái in | Có |
| Chung | Thời gian tạo | Có |
| Chung | Người nhận | Có |
| Chung | Ghi chú giao hàng | Không |
| Chung | Người tạo vận đơn | Không |
| Thanh toán | Thu hộ tiền (COD) | Có |
| Thanh toán | Người gửi trả phí | Không |
| Thanh toán | Phí áp dụng | Có |
| Thanh toán | Người nhận trả | Không |
| Thanh toán | Bên trả phí | Không |

Loại bỏ Dịch vụ vận chuyển và Khai giá. Mã đối soát, Tiền bồi hoàn, Trạng thái đối soát, GTB Thu tiền Pending (4 cột), không gán ý nghĩa GTB. Cấu hình cá nhân, tối thiểu 1 cột, Lưu ghi cấu hình, Bỏ qua không thay đổi, Khôi phục về mặc định. Tab Cài đặt tab chưa có ảnh: không suy diễn danh sách tùy chỉnh hay bật tính năng. Thứ tự cột/drag/drop không quan sát.

## 7. Chi tiết inline — hợp đồng trường
### 7.1 Thông tin người nhận
| Trường | Nguồn | Sửa/kiểm tra |
|---|---|---|
| Người nhận | Snapshot hóa đơn | Sửa theo quyền và trạng thái; kiểm tra không trống khi cần giao (đề xuất validation) |
| Điện thoại | Snapshot | Sửa theo quyền; giữ chuỗi, không ép số làm mất số 0 đầu |
| Địa chỉ chi tiết | Snapshot | Sửa theo quyền; không cập nhật hồ sơ khách |
| Khu vực | Địa chỉ dùng chung | Dropdown; bộ dữ liệu chuẩn và migration địa chỉ Pending |
| Phường/Xã | Địa chỉ dùng chung | Phụ thuộc khu vực, không tự đoán từ địa chỉ text |

### 7.2 Thông tin hóa đơn
| Trường | Hành vi |
|---|---|
| Mã hóa đơn | Liên kết nguồn, click nếu đủ quyền |
| Khách hàng | Hiển thị nguồn; click hồ sơ có quyền nếu có ID khách; khách lẻ không tạo hồ sơ giả |
| Số lượng hàng, Giá trị | Chỉ đọc; nguồn snapshot hóa đơn, cách tính tổng theo đơn vị/giảm giá cần tuân hợp đồng nguồn |
| Ghi chú hóa đơn | Chỉ đọc, sửa tại Hóa đơn nếu được phép |
| Chi nhánh | Không hiển thị |

### 7.3 Thông tin vận chuyển
| Trường | Hành vi/nguồn |
|---|---|
| Mã vận đơn | Tự sinh, unique, bất biến; khác tham chiếu có trường trống |
| Trạng thái giao | Nguồn chung; sửa qua chuyển trạng thái hợp lệ sau khi chốt lifecycle |
| Thời gian tạo / Người tạo | Bất biến, actor nguồn; định dạng giờ shop |
| Thời gian giao / Thời gian hoàn thành | Giữ trường; ý nghĩa dự kiến/thực tế và mốc nguồn Pending |
| Số kiện | Kế thừa dữ liệu đóng gói từ hóa đơn; không mặc định 1 khi chưa có nguồn |
| TL – Kích thước | Kế thừa dữ liệu; giữ g/kg, cm theo nguồn, validation và chỉnh sửa Pending |
| Người giao | Chọn nhân viên nội bộ; phạm vi người đủ quyền/trạng thái phân công Pending |
| Thu hộ tiền COD / Còn cần thu | Hiển thị dự kiến và còn cần thu; không phải xác nhận thực thu; nguồn tính Pending |
| Phí áp dụng, Bên trả phí | Nội bộ, tách khỏi hàng; trường người gửi/nhận trả giữ nhưng hợp đồng chi tiết Pending |
| Ghi chú giao | Sửa theo quyền, audit |
| TL quy đổi, Dịch vụ, Phí trả ĐTGH, Còn cần trả ĐTGH | Bỏ khỏi phạm vi |

Lưu: kiểm tra quyền và trường sửa; lưu thay đổi hợp lệ, audit, không tự sửa hóa đơn/khách, không kích hoạt posting. Không có chính sách sửa sau hoàn thành được xác nhận. In: giữ chức năng in/in lại; mẫu in và xác nhận thành công Pending; mở dialog hoặc Cancel không tự thay cờ đã in. Không copy dữ liệu khách thật từ ảnh vào test/mẫu.

### 7.4 Lịch sử giao hàng
Chỉ đọc; mỗi sự kiện hợp lệ ghi thời gian, actor, trạng thái, ghi chú liên quan (ghi chú là yêu cầu đã duyệt bổ sung, ảnh chỉ có thời gian/đối tác/người tạo/trạng thái). Bỏ cột đối tác. Dùng nguồn sự kiện chung Hóa đơn và Quản lý giao hàng; không sửa/xóa, không ghi lặp cùng event. Không tự đổi state bởi sửa metadata.

## 8. Hợp đồng COD, phí và tồn kho
- Tách giá trị hàng sau giảm giá, phí giao, bên chịu phí, tiền trả trước đã phân bổ, nghĩa vụ phải trả, số COD dự kiến, số tiền thực thu hợp lệ và số còn thu. Thu hộ không đồng nghĩa công nợ đã thu; trạng thái giao thành công không sinh phiếu thu. Nghiệp vụ nộp tiền/đối soát của nhân viên khác với khách đã trả, không tự ghi nhận lần hai.
- Ví dụ minh họa từ số liệu ảnh: hàng 399.000đ, COD 429.000đ, chênh 30.000đ chưa xác định. Nếu giả định phí người nhận 30.000đ và chưa trả trước, nghĩa vụ = 399.000 + 30.000 = 429.000đ. Nếu đã trả trước 100.000đ, COD dự kiến 329.000đ trong ví dụ đơn giản. Đây không phải bằng chứng khoản chênh thực sự là phí ship hay hợp đồng công thức tổng quát. Phân bổ ship/COD/cọc, trường hợp hoàn/trả và thu từng phần còn Pending.
- Chỉ ghi một lần sự kiện thực thu hợp lệ (không phải một phiếu duy nhất cho mọi lần thu). Số tiền đã thu trước không thu lại; tiền ship thu hộ không là doanh thu hàng. Áp dụng BR-REV, không sửa số liệu lịch sử. Chưa cho posting COD tự động trước hợp đồng nguồn và Sổ quỹ.
- Tạo/sửa vận đơn không thay đổi tồn thực tế, giá vốn, thẻ kho. Phiếu đặt vẫn không giữ hàng/trừ kho. Xuất kho chỉ qua sự kiện bán/giao đã chốt (Đã lấy hàng, DEL-D54); không tạo thêm movement cho cùng lượng xuất. Chuyển hoàn chỉ ghi nhận sau khi đã xuất và thực nhận hàng đủ điều kiện; hàng hỏng không auto sellable; chống trùng với phiếu trả và hoàn tiền. Chính sách hủy Pending.

## 9. Business Rules
| BR | Quy tắc | Trace |
|---|---|---|
| BR-SHIP-01 | Chứng từ nguồn là hóa đơn giao hàng đã ghi nhận; không tạo từ phiếu đặt hay hóa đơn tại shop; một vận đơn giao đi cho một hóa đơn. | D01–07 |
| BR-SHIP-02 | Mã nội bộ duy nhất, bất biến; tạo lặp không sinh bản thứ hai. Khóa duy nhất nguồn và cơ chế retry là đề xuất kỹ thuật, cần nghiệm thu. | D04–07,53 |
| BR-SHIP-03 | Bộ lọc và tìm kiếm dùng chung; đếm từng tab theo các điều kiện không gồm tab trạng thái đang chọn, độc lập phân trang; Tất cả không đếm trùng. | D08–37 |
| BR-SHIP-04 | Cấu hình riêng tài khoản, tối thiểu một cột, Bỏ qua không ghi; tab config Pending. | D38–44 |
| BR-SHIP-05 | Snapshot thông tin nhận từ hóa đơn, không ghi ngược hồ sơ khách; dữ liệu tài chính/hàng hóa hóa đơn chỉ đọc. | D45–52 |
| BR-SHIP-06 | Mã, người và giờ tạo bất biến; số kiện, khối lượng/kích thước giữ từ nguồn; không quy đổi cân nặng/carrier; người giao là nhân viên nội bộ. | D53–60 |
| BR-SHIP-07 | Lưu chỉ sửa trường hợp lệ theo quyền/trạng thái, audit; không dùng nút Lưu để vượt cổng chuyển trạng thái hoặc tài chính. | D47,61,83 |
| BR-SHIP-08 | In/reprint không đổi trạng thái giao, kho, tài chính; không tự coi mở print preview là đã in. | D62–63 |
| BR-SHIP-09 | COD dự kiến là khoản phải thu hộ hợp lệ còn lại; trả trước phân bổ không thu lại. COD dự kiến, thực thu và tiền nộp về shop không phải một chỉ số; hợp đồng custody/đối soát Pending. | D64–66,70–72 |
| BR-SHIP-10 | Giá hàng và phí giao tách riêng; payer sender/receiver; không có phí đối tác; phân loại phí, nguồn số liệu và công thức phân bổ Pending. | D67–69 |
| BR-SHIP-11 | Giao thành công không tự tạo phiếu thu COD. Chỉ ghi sự kiện thực thu hợp lệ một lần; doanh thu theo BR-REV, không tính phí thu hộ hay cọc lần hai. | D65,70–72 |
| BR-SHIP-12 | Tạo/chỉnh metadata vận đơn không ghi thẻ kho, giá vốn hoặc số lượng; thời điểm xuất hàng Pending, chỉ một nghiệp vụ nguồn ghi kho. | D73–74 |
| BR-SHIP-13 | Chuyển hoàn chỉ nhập lại hàng thực nhận, từng xuất và đủ điều kiện; liên kết nguồn để tránh nhập/hoàn tiền trùng với RET; hủy Pending. | D75–77 |
| BR-SHIP-14 | Sự kiện trạng thái chung được ghi lịch sử bất biến, thời gian/actor/state/note; ánh xạ từ vận đơn sang hóa đơn theo DEL-D49–50; thanh toán độc lập. | D36–37,78–82 |
| BR-SHIP-15 | Tách quyền xem, sửa, giao việc, cập nhật trạng thái, COD, in và xuất; kiểm tra phía server là đề xuất kỹ thuật bắt buộc nghiệm thu trước bật chức năng. | D83 |

## 10. User Flows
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

## 11. Phân quyền và cổng triển khai
Tách quyền xem, sửa, phân công, cập nhật trạng thái, xác nhận COD, in, xuất. Kiểm tra quyền đọc chứng từ nguồn độc lập. Ma trận role và field-level ACL, log truy cập, optimistic locking/idempotency, mã số và ràng buộc uniqueness là yêu cầu thiết kế cần nghiệm thu; không tuyên bố đã implement. Không bật nghiệp vụ Pending chỉ vì hiển thị trường hoặc có UI. Các thao tác không đủ quyền phải bị chặn cả API (đề xuất kỹ thuật), không dùng ẩn nút làm bảo mật duy nhất.

## 12. Dependencies
| ID | Phạm vi còn mở | Phụ thuộc |
|---|---|---|
| DEP-SHIP-01 | Vòng đời trạng thái, Khác, điều kiện chuyển/hủy, mapping hóa đơn và đơn đặt; mốc hoàn thành | Quản lý giao hàng — Pending |
| DEP-SHIP-02 | Thời điểm xuất kho, hoàn tồn khi chuyển hoàn, cost/negative inventory, chống trùng RET | Quản lý giao hàng/Inventory/RET — Pending |
| DEP-SHIP-03 | COD dự kiến, xác nhận thực thu, bàn giao tiền, đối soát nội bộ, phân bổ hàng/ship và cọc | Sổ quỹ/Quản lý giao hàng/Dashboard — Pending |
| DEP-SHIP-04 | Mã đối soát, tiền bồi hoàn, GTB Thu tiền; chỉ giữ Pending, không hiện cột hoạt động | Sổ quỹ — Pending |
| DEP-SHIP-05 | Cài đặt tab; dropdown Khác và trạng thái; thời gian giao và hoàn thành | Quản lý giao hàng/UI — Pending |
| DEP-SHIP-06 | Mẫu in, xác nhận đã in, menu export và mẫu file | Thiết lập/UI — Pending |
| DEP-SHIP-07 | Ma trận field/state/role, phân công nhân viên, API, audit, retry/concurrency | RBAC/Technical Design — Pending |
| DEP-SHIP-08 | Nguồn số kiện, đơn vị và tính chỉnh sửa thông tin kiện; dữ liệu phí người gửi/nhận, địa chỉ | Hóa đơn/Khách hàng — Pending |
## 13. Traceability và quyết định
| ID | Nội dung | Quyết định đã xác nhận |
|---|---|---|
| SHIP-D01 | Phạm vi | Vận đơn phục vụ tự giao hàng nội bộ shop. |
| SHIP-D02 | Đối tác | Không tích hợp hãng vận chuyển. |
| SHIP-D03 | Chi nhánh | Loại bỏ vì chỉ có một cửa hàng. |
| SHIP-D04 | Tạo vận đơn | Tự sinh từ hóa đơn giao hàng được ghi nhận thành công. |
| SHIP-D05 | Bán tại shop | Không sinh vận đơn. |
| SHIP-D06 | Mã vận đơn | Tự sinh mã nội bộ duy nhất. |
| SHIP-D07 | Số vận đơn | Một vận đơn giao đi trên một hóa đơn giai đoạn đầu; tách nhiều Pending. |
| SHIP-D08 | Sắp xếp | Mới nhất theo thời gian tạo. |
| SHIP-D09 | Phân trang | Mặc định 20; 10/20/50/100. |
| SHIP-D10 | Checkbox | Chọn nhiều để xuất file. |
| SHIP-D11 | Selection | Giữ qua các trang, xóa khi đổi bộ lọc hoặc tab. |
| SHIP-D12 | Chi tiết inline | Chỉ mở một vận đơn tại một thời điểm. |
| SHIP-D13 | Empty | Hiện không tìm thấy kết quả. |
| SHIP-D14 | Xuất file | Excel/CSV theo lựa chọn hoặc kết quả lọc. |
| SHIP-D15 | Thời gian tạo | Mặc định tháng này. |
| SHIP-D16 | Thời gian hoàn thành | Mặc định toàn thời gian. |
| SHIP-D17 | Bộ lọc ngày | Tái sử dụng bộ lọc thời gian chung. |
| SHIP-D18 | Trạng thái in | Đã in, Chưa in. |
| SHIP-D19 | Bên trả phí | Người nhận, Người gửi. |
| SHIP-D20 | Thu hộ tiền | Có COD, Không COD. |
| SHIP-D21 | Người tạo | Chọn nhiều nhân viên. |
| SHIP-D22 | Nhân viên ngừng hoạt động | Vẫn có trong bộ lọc lịch sử. |
| SHIP-D23 | Khu vực | Dùng chung dữ liệu địa chỉ. |
| SHIP-D24 | Đối tác giao hàng | Loại bỏ bộ lọc. |
| SHIP-D25 | Khai giá, bảo hiểm | Loại bỏ. |
| SHIP-D26 | Đối soát nhanh | Loại bỏ. |
| SHIP-D27 | Đối soát COD nội bộ | Pending Quản lý giao hàng và Sổ quỹ. |
| SHIP-D28 | Checkbox rỗng | Không giới hạn nhóm tương ứng. |
| SHIP-D29 | Tìm nhanh | Theo mã vận đơn. |
| SHIP-D30 | Tìm nâng cao | Mã vận đơn, tên hoặc điện thoại người nhận, mã hóa đơn, ghi chú giao hàng. |
| SHIP-D31 | Mã đối soát | Pending. |
| SHIP-D32 | Quy tắc tìm | Kế thừa Hóa đơn. |
| SHIP-D33 | Tab mặc định | Tất cả. |
| SHIP-D34 | Đếm tab | Theo bộ lọc hiện tại, độc lập trang phân trang. |
| SHIP-D35 | Khác | Chứa trạng thái không hiện trực tiếp. |
| SHIP-D36 | Nguồn trạng thái | Dùng chung với Hóa đơn và Quản lý giao hàng. |
| SHIP-D37 | Vòng đời | Chờ Quản lý giao hàng chốt đầy đủ. |
| SHIP-D38 | Cài đặt hiển thị | Popup hai tab. |
| SHIP-D39 | Cài đặt cột | Giữ 15 cột phù hợp tại mục cấu hình. |
| SHIP-D40 | Lưu cấu hình | Riêng theo tài khoản. |
| SHIP-D41 | Tối thiểu | Một cột. |
| SHIP-D42 | Bỏ qua | Không áp dụng thay đổi. |
| SHIP-D43 | Khôi phục | Cho phép về mặc định. |
| SHIP-D44 | Cài đặt tab | Pending giao diện và hành vi. |
| SHIP-D45 | Tab chi tiết | Thông tin và Lịch sử giao hàng. |
| SHIP-D46 | Người nhận | Snapshot từ hóa đơn khi tạo vận đơn. |
| SHIP-D47 | Sửa người nhận | Theo trạng thái và quyền. |
| SHIP-D48 | Sửa địa chỉ | Không tự cập nhật hồ sơ khách hàng. |
| SHIP-D49 | Mã hóa đơn | Mở hóa đơn nếu có quyền. |
| SHIP-D50 | Khách hàng | Mở hồ sơ nếu có quyền. |
| SHIP-D51 | Hàng hóa và giá trị | Chỉ đọc. |
| SHIP-D52 | Ghi chú hóa đơn | Chỉ đọc, sửa tại Hóa đơn. |
| SHIP-D53 | Mã vận đơn | Không sửa sau khi sinh. |
| SHIP-D54 | Người tạo, thời gian tạo | Không chỉnh sửa. |
| SHIP-D55 | Số kiện | Kế thừa dữ liệu đóng gói từ hóa đơn. |
| SHIP-D56 | Trọng lượng, kích thước | Giữ để hỗ trợ giao nội bộ. |
| SHIP-D57 | Trọng lượng quy đổi | Loại bỏ. |
| SHIP-D58 | Người giao | Chọn nhân viên giao hàng nội bộ. |
| SHIP-D59 | Dịch vụ vận chuyển | Loại bỏ. |
| SHIP-D60 | Ghi chú giao hàng | Sửa theo quyền. |
| SHIP-D61 | Lưu | Chỉ cập nhật dữ liệu hợp lệ, có audit. |
| SHIP-D62 | In | In hoặc in lại; mẫu in Pending. |
| SHIP-D63 | Trạng thái in | Cách xác nhận in thành công Pending; mở cửa sổ in không đồng nghĩa đã in. |
| SHIP-D64 | COD dự kiến | Từ nghĩa vụ còn phải thu của giao dịch giao hàng. |
| SHIP-D65 | Tiền trả trước | Không thu trùng. |
| SHIP-D66 | Trạng thái COD | Độc lập trạng thái giao hàng. |
| SHIP-D67 | Phí giao hàng | Lưu riêng giá trị hàng hóa. |
| SHIP-D68 | Bên chịu phí | Người gửi hoặc người nhận. |
| SHIP-D69 | Phí trả đối tác | Loại bỏ. |
| SHIP-D70 | Giao thành công | Không tự xác nhận COD đã thu. |
| SHIP-D71 | Phiếu thu COD | Chỉ ghi một lần theo sự kiện thực thu hợp lệ. |
| SHIP-D72 | Doanh thu | Kế thừa Dashboard thực thu. |
| SHIP-D73 | Tạo/sửa vận đơn | Không trực tiếp đổi tồn kho. |
| SHIP-D74 | Thời điểm xuất kho | Chờ Quản lý giao hàng, không xuất trùng hóa đơn. |
| SHIP-D75 | Chuyển hoàn | Chỉ hoàn tồn lượng đã xuất và thực nhận đủ điều kiện. |
| SHIP-D76 | Trả hàng/chuyển hoàn | Không nhập kho hoặc hoàn tiền trùng. |
| SHIP-D77 | Hủy vận đơn | Điều kiện và ảnh hưởng kho, tài chính Pending. |
| SHIP-D78 | Lịch sử | Tự ghi khi thay đổi trạng thái. |
| SHIP-D79 | Thông tin lịch sử | Thời gian, người thực hiện, trạng thái, ghi chú liên quan. |
| SHIP-D80 | Đối tác trong lịch sử | Loại bỏ. |
| SHIP-D81 | Sửa lịch sử | Không cho phép. |
| SHIP-D82 | Đồng bộ | Hóa đơn, Vận đơn, Quản lý giao hàng cùng nguồn trạng thái. |
| SHIP-D83 | Phân quyền | Tách xem, sửa, phân công, cập nhật trạng thái, xác nhận COD, in, xuất file. |

## 14. Danh mục feature
| Feature | Chức năng | SHIP-D |
|---|---|---|
| FT-SHIP-01 | Sinh vận đơn và liên kết nguồn | 01–07 |
| FT-SHIP-02 | Danh sách, phân trang, chọn và xuất | 08–14 |
| FT-SHIP-03 | Bộ lọc | 15–28 |
| FT-SHIP-04 | Tìm kiếm | 29–32 |
| FT-SHIP-05 | Tab trạng thái | 33–37 |
| FT-SHIP-06 | Cấu hình hiển thị | 38–44 |
| FT-SHIP-07 | Thông tin người nhận/hóa đơn | 45–52 |
| FT-SHIP-08 | Thông tin vận chuyển và thao tác | 53–63 |
| FT-SHIP-09 | COD và phí | 64–72 |
| FT-SHIP-10 | Tồn kho, chuyển hoàn và hủy | 73–77 |
| FT-SHIP-11 | Lịch sử và đồng bộ | 78–82 |
| FT-SHIP-12 | Phân quyền | 83 |

Bản baseline này không xác nhận các điều kiện chuyển trạng thái hoặc posting giao hàng. Không kiểm thử ứng dụng, không sửa mã nguồn.

## 15. Acceptance Criteria / Test Cases

Các cặp AC/TC dưới đây là đặc tả kiểm thử, chưa thực thi; các tình huống Pending chỉ là điều kiện an toàn/kiểm tra sau khi chốt phụ thuộc.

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

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff cần quyền `shipment.view` (kèm `invoice.view` và `customer.sensitive.view`); chỉ xem vận đơn mình lập hoặc được giao phụ trách, mở toàn bộ khi có `shipment.view.others`. Chuyển trạng thái và nhận hàng hãng chuyển hoàn cần `shipment.process`. In cần `invoice.print` và chứng từ đúng phạm vi. Phân công, đổi người bán, sửa thông tin phụ ngoài phạm vi đã cấp, hủy đơn, xác nhận COD, ghi nợ hãng, hoàn tiền, thiết lập, tổng quan và xuất file giữ Admin. Dòng tổng, bộ lọc và API chi tiết theo đúng phạm vi; ngoài phạm vi 404; ẩn giá vốn, quỹ, phiếu thu chi, khoản hãng nợ, vẫn hiện tiền khách cần trả.
