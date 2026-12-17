# SCR-ORD-INV-001 — Danh sách và chi tiết Hóa đơn

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0.2 giới hạn · 02/12/2026.** Người dùng xác nhận INV-D01–60, bao gồm các quyết định hoãn. Không phải nghiệm thu production. Nguồn: 16 ảnh trong cuộc trò chuyện và quyết định đã xác nhận; không thực hiện thao tác trên KiotViet. Không đưa thông tin liên hệ khách thật vào ví dụ.

## 1. Phạm vi và điều hướng

Menu Đơn hàng có hai đề mục Đơn hàng/Giao hàng (nhãn phân nhóm, không cần route riêng; cách trình bày đề xuất). Chỉ năm mục Đặt hàng, Hóa đơn, Trả hàng, Vận đơn, Quản lý giao hàng. Đặt hàng đã có BOOK-001/002/003 baseline giới hạn; không loại khỏi scope. Không làm menu Đối tác giao hàng; không đồng nghĩa xóa dữ liệu tham chiếu vận chuyển. Trang + Tạo mới có đặc tả riêng SCR-ORD-INV-002 Functional Baseline v1.0.3 giới hạn; không định nghĩa luồng bán hàng tại đây.

## 2. Nguồn tham chiếu

| Ảnh | Quan sát |
|---|---|
| 01 | Menu Đơn hàng; yêu cầu chỉ giữ năm mục. |
| 02 | Danh sách, thanh tìm kiếm, toolbar, sao, checkbox, hàng tổng, 15 dòng/79 giao dịch tại thời điểm chụp. |
| 03 | Sidebar trên: thời gian, giao hàng, trạng thái hóa đơn/trả hàng/giao hàng, đối tác và thời gian giao. |
| 04 | Sidebar dưới: đối tác, thời gian giao, khu vực, phương thức, người tạo/bán, bảng giá, kênh bán, loại thu khác. |
| 05 | Cây trạng thái: Lấy hàng mở rộng. |
| 06 | Cây trạng thái: Giao hàng mở rộng. |
| 07 | Cây trạng thái: Chuyển hoàn mở rộng. |
| 08 | Dropdown khu vực: các tỉnh/thành; cấp dưới chưa xác minh. |
| 09 | Dropdown phương thức: Tiền mặt, Thẻ, Chuyển khoản, Ví. |
| 10 | Dropdown bảng giá: Bảng giá chung, ƯU ĐÃI. |
| 11 | Dropdown thu khác: Phí Ship, Phí Ship qua ĐVVC, Phí Thu COD. |
| 12 | Tìm nâng cao thu gọn 3 trường. |
| 13 | Tìm nâng cao mở rộng 7 trường. |
| 14 | Cấu hình 36 cột, 9 bật. |
| 15 | Tab Thông tin: một hàng giá 850.000 giảm 100.000, phí 30.000, khách cần trả 780.000, đã trả 0; nút thao tác. |
| 16 | Tab Lịch sử giao hàng: thời gian, mã vận đơn, đối tác, người tạo, trạng thái. |

Hai tab Thông tin và Lịch sử giao hàng quan sát được. Người dùng ban đầu xác nhận còn hai tab tài chính, sau đó yêu cầu bỏ chúng khỏi UI; phạm vi hiện hành chỉ hai tab. Không khẳng định quyền chính xác theo tên vai trò. Số liệu ảnh chỉ minh họa, không hardcode.

## 3. Danh mục chức năng

| ID | Chức năng | INV-D liên quan |
|---|---|---|
| FT-INV-001 | Danh sách, phân trang, sao | 02–08 |
| FT-INV-002 | Cấu hình cột | 09,39–42 |
| FT-INV-003 | Bộ lọc chung | 12–19,21–29 |
| FT-INV-004 | Cây trạng thái giao hàng | 20,30–33 |
| FT-INV-005 | Tìm kiếm | 34–38 |
| FT-INV-006 | Xuất và hàng tổng | 06–07,43 |
| FT-INV-007 | Chi tiết và hai tab | 44–53 |
| FT-INV-008 | Thao tác hóa đơn | 54–60 |
| FT-INV-009 | Phạm vi, quyền và điều khiển hoãn | 01,10–11,47 |

## 4. Bố cục danh sách, trạng thái và bộ lọc

Sidebar có thể cuộn; toolbar tìm nhanh, + Tạo mới, ba chấm, cấu hình cột, bánh răng, dấu hỏi. Nút + Tạo mới và menu chưa đặc tả; không tự mở giao diện hoặc hành vi tài chính. Bảng có checkbox và sao riêng, hàng tổng, vùng cuộn ngang, phân trang. Mặc định ngày tạo giảm dần; khóa phụ ổn định là đề xuất kỹ thuật. Mặc định 20 dòng khác ảnh 15; lựa chọn 10/20/50/100. Sao riêng tài khoản, sao header lọc. Chọn nhiều chỉ cho xuất. Giữ ID đã chọn khi chuyển trang, xóa khi tìm/lọc thay đổi; khi đổi cỡ trang cách xử lý chi tiết theo common/đề xuất giữ ID nếu tập lọc không đổi. Mở một detail, đổi dòng đóng dòng cũ, checkbox/sao không mở detail. Loading/empty/error/retry, bảo vệ phản hồi truy vấn cũ.

| Bộ lọc | Mặc định | Hợp đồng |
|---|---|---|
| Thời gian bán | Tháng này | FT-COMMON-001, ngày bán không phải ngày tạo; tùy chỉnh ngày hợp lệ |
| Giao hàng | Cả hai | Không giao hàng/Giao hàng |
| Trạng thái hóa đơn | Đang xử lý, Hoàn thành | Hai lựa chọn khác Không giao được, Đã hủy |
| Trả hàng | Cả hai | Có trả nếu ít nhất một phiếu trả bán đã hoàn thành |
| Trạng thái giao hàng | Không giới hạn | Cây 12 trạng thái lá, áp dụng riêng |
| Thời gian giao hàng | Toàn thời gian | Mốc sự kiện nguồn Pending; không tự lấy ngày bán |
| Khu vực giao | Chưa chọn | Dùng địa chỉ Khách hàng, hợp đồng cấp vùng Pending |
| Phương thức thanh toán | Chưa chọn | Phương thức thực tế; ảnh có tiền mặt/thẻ/chuyển khoản/ví; tập được hỗ trợ và giao dịch nhiều phương thức chờ tạo hóa đơn |
| Người tạo / Người bán | Chưa chọn | Độc lập, nhiều chọn, nhân viên inactive vẫn lọc được lịch sử |
| Bảng giá | Chưa chọn | Theo bảng đã dùng, gồm hết hiệu lực có lịch sử |
| Loại thu khác | Chưa chọn | Ba loại quan sát; công thức chờ màn nguồn |

Bỏ lọc đối tác giao hàng và kênh bán. Không chọn tất cả checkbox của một nhóm nghĩa là không giới hạn nhóm đó. AND giữa các nhóm, OR trong nhóm là cách triển khai đề xuất nhất quán với common; khi áp điều kiện giao hàng cụ thể, loại phiếu không có dữ liệu giao phù hợp (đề xuất, cần chốt nguồn). Không dùng nhãn trạng thái hóa đơn thay cho trạng thái vận chuyển.

### Cây trạng thái giao hàng

- Chờ xử lý (lá)
- Lấy hàng: Đang lấy hàng, Chờ lấy lại, Đã lấy hàng
- Giao hàng: Đang giao hàng, Chờ giao lại
- Giao thành công (lá độc lập)
- Chuyển hoàn: Chờ chuyển hoàn, Đang chuyển hoàn, Chờ chuyển hoàn lại
- Đã chuyển hoàn (lá độc lập)
- Đã hủy (lá độc lập)

Cha chọn toàn bộ con; chọn một phần cha indeterminate. Chọn tất cả tác động tập lá nháp. Chỉ nút Áp dụng commit tập lá; đóng không áp dụng giữ giá trị đã áp trước đó (đề xuất an toàn). Không chọn lá nghĩa là không lọc theo trạng thái. Vòng đời và mapping carrier, thời gian giao, vận đơn nhiều lần chưa chốt.

## 5. Tìm kiếm

Nhanh theo mã hóa đơn. Advanced thu gọn: mã hóa đơn; mã/tên hàng; mã/tên/điện thoại KH. Mở rộng thêm mã vận đơn, mã đặt hàng (chờ nguồn, chưa bật), ghi chú phiếu, ghi chú hàng hóa. AND giữa trường; OR các thuộc tính trong trường. Không phân biệt hoa thường, hỗ trợ không dấu. Thu gọn giữ điều kiện; nhấn Tìm kiếm áp dụng, reset trang và selection. Tìm dòng hàng không nhân bản hóa đơn; tìm mã liên kết theo ID/snapshot được quyền xem. Dữ liệu cá nhân không đưa vào log tìm kiếm không cần thiết. Chuẩn khớp một phần/chính xác theo loại mã và kết hợp ghi chú dòng khác nhau là chi tiết kỹ thuật cần kiểm thử.

## 6. Cấu hình cột

36 cột ảnh, 9 bật mặc định; loại 3, giữ 3 cột dự trữ chưa bật: tối đa 30 cột trong phạm vi ban đầu, tùy quyền và nguồn. Không khẳng định tất cả 30 cột sẵn sàng. Checkbox và sao là điều khiển không tính vào số cột. Cấu hình theo tài khoản/màn hình, ít nhất một cột hợp lệ, khôi phục mặc định; không ảnh hưởng dữ liệu. Áp dụng FT-COMMON-002. Không đưa dữ liệu nhạy cảm ra API khi thiếu quyền.

| Cột | Mặc định tham chiếu | Scope |
|---|---|---|
| Mã hóa đơn | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Mã vận đơn | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Trạng thái giao hàng | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Mã đối soát | Tắt | Chưa bật, chờ module nguồn |
| Thời gian | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Thời gian tạo | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Ngày cập nhật | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Mã đặt hàng | Tắt | Chưa bật, chờ module nguồn |
| Mã trả hàng | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Mã KH | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Khách hàng | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Email | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Điện thoại | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Địa chỉ | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Khu vực | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Phường/Xã | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Ngày sinh | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Chi nhánh | Tắt | Loại bỏ |
| Người bán | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Người tạo | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Kênh bán | Tắt | Loại bỏ |
| Đối tác giao hàng | Tắt | Loại bỏ |
| Ghi chú | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Tổng tiền hàng | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Giảm giá | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Tổng sau giảm giá | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Giảm thuế | Tắt | Chưa bật, chờ module nguồn |
| Thu khác | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Khách cần trả | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Khách đã trả | Bật | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Chiết khấu thanh toán | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Còn cần thu (COD) | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Phí trả ĐTGH | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Ghi chú trạng thái giao hàng | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Thời gian giao hàng | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |
| Trạng thái | Tắt | Trong phạm vi cấu hình, phụ thuộc quyền và nguồn dữ liệu |

## 7. Chi tiết hóa đơn

### 7.1 Tab Thông tin

Hiển thị khách, mã hóa đơn, trạng thái; không hiển thị chi nhánh trong phạm vi một shop (đề xuất nhất quán với D39). Người tạo bất biến; người bán/ngày bán có điều khiển tham chiếu nhưng quyền sửa theo trạng thái chưa xác định, không bật sửa trước khi có nguồn. Bỏ Kênh bán chỉnh sửa. Bảng giá snapshot; không tính lại giá khi đổi bảng giá nguồn. Khối giao hàng mở/thu gọn; nội dung mở rộng Pending. Bảng hàng gồm mã/tên, số lượng, đơn giá, giảm giá, giá bán, thành tiền. Link SKU và khách mở đúng đối tượng nếu được quyền. Ghi chú và tổng kết; quyền sửa ghi chú hóa đơn, trạng thái, ngày bán, người bán chưa được chốt riêng, không tự áp quy tắc phiếu nhập cho hóa đơn.

Ví dụ 1 đơn vị: 850.000 − 100.000 = 750.000 tiền hàng; giảm hóa đơn 0; phí Ship qua ĐVVC 30.000; khách cần trả 780.000; đã trả 0. Đây là ví dụ quan sát, không phải công thức đầy đủ của mọi hóa đơn.

### 7.2 Tab Lịch sử giao hàng

Chỉ đọc: thời gian, mã vận đơn, đối tác (tham chiếu nếu có, không phải bộ lọc/cột danh sách), người tạo, trạng thái. Mã vận đơn vắng hiển thị dấu trống; điều hướng khi module nguồn sẵn sàng và có quyền. Trình tự và mapping trạng thái chờ Vận đơn. Loading/empty/error riêng tab.

### 7.3 Hai tab tài chính ngoài phạm vi UI

Lịch sử thanh toán và Lịch sử chiết khấu không triển khai tab/placeholder UI ở phiên bản hiện hành. REM-ORD-002/003 đóng, không cần ảnh. Dữ liệu thanh toán, chiết khấu, công nợ và audit vẫn là hợp đồng nghiệp vụ; không xóa hoặc bỏ ghi nhận. RBAC server/UI áp dụng cho dữ liệu và chức năng còn lại.

## 8. Ma trận thao tác và trạng thái

| Thao tác | Quy tắc | Phần chưa chốt |
|---|---|---|
| Hủy | Không bật tự động; cần chính sách hoàn tồn, công nợ, tiền, vận chuyển | Tất cả trạng thái Pending |
| Sao chép | Giao dịch mới từ khách/hàng, không sao chép mã, thanh toán/vận đơn | Giá và trạng thái bản sao, lưu/ghi nhận nguồn Pending |
| Chỉnh sửa | Không mở sửa dữ liệu khi chưa có quy tắc | Ma trận trạng thái chờ tạo mới |
| Lưu | Chỉ trường đã cho phép, kiểm quyền và audit | Danh mục trường và hành vi lỗi chờ nguồn |
| Trả hàng | Liên kết hóa đơn gốc | Lượng, trạng thái đủ điều kiện, tiền hoàn chờ Trả hàng |
| In | Trong scope | Mẫu và quyền chi tiết Pending |
| Tạo QR | Không tự sinh QR từ dữ liệu chưa chốt | Mục đích, dữ liệu, phương thức Pending |

Đang xử lý/Hoàn thành/Không giao được/Đã hủy là nhãn danh sách, không đồng nhất trạng thái thanh toán, giao hàng hoặc trả hàng. Chưa có state machine chuyển trạng thái; tuyệt đối không tự ghi tồn hay công nợ chỉ vì thay nhãn. Thao tác tài chính chưa có contract bị chặn. Lưu hợp lệ cần audit actor, thời gian, trường cũ/mới theo quyền; không ghi thông tin nhạy cảm vào log không cần thiết. UI lỗi mạng giữ ngữ cảnh; chống click lặp và truy cập trái quyền là yêu cầu thiết kế, chưa kiểm thử.

## 9. Xuất và chỉ số tổng

D06 xác nhận checkbox phục vụ xuất, nhưng menu ba chấm và định dạng cụ thể của Hóa đơn chưa quan sát/chưa chốt. Tái sử dụng FT-COMMON-003 như đề xuất: selected hoặc toàn bộ tập lọc, XLSX/CSV, không xuất trái quyền, bảo toàn mã và số 0 đầu, chống formula injection; mẫu/entry point Pending. Không bật tính năng mới ngoài phạm vi đã xác nhận.

Hàng tổng D43 trên toàn bộ tập lọc hợp lệ, loại hóa đơn hủy khỏi chỉ số tài chính; không chỉ trang. Hóa đơn bị hủy vẫn hiện trong danh sách nếu lọc. Công thức từng chỉ số, xử lý Không giao được, hoàn tiền và điều chỉnh, phân bổ thanh toán chưa chốt. Không dùng hàng tổng hóa đơn để tính doanh thu Dashboard. BR-REV ghi nhận tiền hàng thực thu đủ điều kiện sau giảm giá, loại phí thu hộ, COD khi xác nhận thu, cọc khi phân bổ, thu nợ phần mới thu, hoàn trả không tính hai lần. Không thay đổi quy tắc Dashboard. Giá bán lịch sử theo snapshot đã dùng; nguồn tồn kho và thời điểm trừ tồn chờ nghiệp vụ bán hàng.

## 10. Luồng người dùng

1. Mở trang → tải bộ lọc mặc định và cột theo quyền → danh sách/hàng tổng/empty/error.
2. Đổi tìm kiếm/lọc → commit điều kiện → reset trang/selection → hiển thị kết quả. Đổi trang giữ lựa chọn.
3. Mở một dòng → tab Thông tin → chọn tab được quyền → xem lịch sử hoặc mở link liên module; trạng thái lỗi không phá danh sách.
4. Chọn checkbox → điểm mở xuất được xác nhận sau → validate quyền và tập đích → file hoặc thông báo; không ghi nghiệp vụ.
5. Mở thao tác Hủy/Sửa/Lưu/Trả/Sao chép/QR: chỉ cho thực thi khi module nguồn có hợp đồng và quyền; không tự mở hành vi chưa chốt.

## 11. Nhật ký quyết định (60/60)

| ID | Quyết định đã xác nhận | Phạm vi mở |
|---|---|---|
| INV-D01 | Menu chỉ 5 mục Đặt hàng, Hóa đơn, Trả hàng, Vận đơn, Quản lý giao hàng; Đặt hàng danh sách đã phân tích (BOOK-001); tạo/xử lý Pending. | Confirmed (cập nhật trạng thái) |
| INV-D02 | Sắp xếp ngày tạo mới nhất trước. | Confirmed |
| INV-D03 | Phân trang mặc định 20; 10/20/50/100. | Confirmed |
| INV-D04 | Sao lưu riêng theo tài khoản. | Confirmed |
| INV-D05 | Sao tiêu đề lọc phiếu đã đánh dấu. | Confirmed |
| INV-D06 | Checkbox chỉ phục vụ xuất; không hủy hàng loạt. | Confirmed |
| INV-D07 | Giữ selection qua trang; xóa khi đổi tìm kiếm hoặc lọc. | Confirmed |
| INV-D08 | Chỉ một chi tiết inline mở tại một thời điểm. | Confirmed |
| INV-D09 | Cấu hình cột theo tài khoản, tối thiểu một cột, khôi phục mặc định. | Confirmed |
| INV-D10 | Menu ba chấm toolbar Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D11 | Bánh răng, dấu hỏi Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D12 | Thời gian mặc định Tháng này. | Confirmed |
| INV-D13 | Lọc theo ngày bán; bộ lọc thời gian chung. | Confirmed |
| INV-D14 | Giao hàng/Không giao hàng, mặc định cả hai. | Confirmed |
| INV-D15 | Trạng thái hóa đơn: Đang xử lý, Hoàn thành, Không giao được, Đã hủy. | Confirmed |
| INV-D16 | Mặc định Đang xử lý và Hoàn thành. | Confirmed |
| INV-D17 | Trạng thái trả hàng: Có/Không; mặc định cả hai. | Confirmed |
| INV-D18 | Có trả hàng khi có ít nhất một phiếu trả đã hoàn thành. | Confirmed |
| INV-D19 | Không chọn trạng thái trong nhóm checkbox nghĩa là không giới hạn nhóm đó. | Confirmed |
| INV-D20 | Bộ lọc trạng thái giao hàng dạng cây nhiều lựa chọn. | Confirmed |
| INV-D21 | Bỏ lọc Đối tác giao hàng. | Confirmed |
| INV-D22 | Thời gian giao hàng mặc định Toàn thời gian; mốc thời gian nguồn Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D23 | Khu vực giao hàng dùng chung nguồn địa chỉ Khách hàng. | Confirmed |
| INV-D24 | Phương thức thanh toán lọc theo phương thức thực tế sử dụng. | Confirmed |
| INV-D25 | Người tạo, Người bán độc lập, chọn nhiều. | Confirmed |
| INV-D26 | Nhân viên ngừng hoạt động vẫn có trong lọc lịch sử, có nhãn. | Confirmed |
| INV-D27 | Bảng giá chung và phụ, gồm bảng hết hiệu lực nếu có lịch sử. | Confirmed |
| INV-D28 | Bỏ lọc Kênh bán. | Confirmed |
| INV-D29 | Giữ Phí Ship, Phí Ship qua ĐVVC, Phí Thu COD; công thức Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D30 | Chọn nhóm cha chọn toàn bộ trạng thái con. | Confirmed |
| INV-D31 | Chọn một phần con hiển thị trạng thái cha indeterminate. | Confirmed |
| INV-D32 | Chỉ cập nhật lọc cây khi Áp dụng. | Confirmed |
| INV-D33 | Vòng đời giao hàng Pending Vận đơn/Quản lý giao hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D34 | Tìm nhanh theo mã hóa đơn. | Confirmed |
| INV-D35 | Tìm nâng cao 7 trường; mã đặt hàng chờ Đặt hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D36 | Không phân biệt hoa thường, hỗ trợ tiếng Việt không dấu. | Confirmed |
| INV-D37 | AND giữa trường, OR giữa mã/tên/điện thoại trong một trường. | Confirmed |
| INV-D38 | Thu gọn giữ giá trị điều kiện. | Confirmed |
| INV-D39 | Bỏ cột Chi nhánh. | Confirmed |
| INV-D40 | Bỏ cột Kênh bán và trường chỉnh sửa Kênh bán trong chi tiết. | Confirmed |
| INV-D41 | Bỏ cột Đối tác giao hàng; giữ dữ liệu tham chiếu giao hàng khi cần. | Confirmed |
| INV-D42 | Giảm thuế, Mã đối soát, Mã đặt hàng giữ dependency, chưa bật. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D43 | Hàng tổng toàn tập lọc hợp lệ, không giới hạn trang; không cộng hóa đơn hủy vào chỉ số tài chính. | Confirmed |
| INV-D44 | Thay bằng đúng hai tab Thông tin/Lịch sử giao hàng theo yêu cầu mới. | Superseded — phạm vi v1.0.1 |
| INV-D45 | Lịch sử thanh toán loại khỏi UI, không xóa dữ liệu tài chính/audit. | Superseded — ngoài phạm vi UI |
| INV-D46 | Lịch sử chiết khấu loại khỏi UI, không xóa dữ liệu tài chính/audit. | Superseded — ngoài phạm vi UI |
| INV-D47 | Quyền xem tab kiểm soát UI và API. | Confirmed |
| INV-D48 | Click mã khách/hàng mở đối tượng tương ứng nếu có quyền. | Confirmed |
| INV-D49 | Người tạo tự động ghi nhận, bất biến. | Confirmed |
| INV-D50 | Người bán/ngày bán quyền sửa theo trạng thái, chờ tạo hóa đơn. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D51 | Bảng giá đã sử dụng là snapshot, không tự tính lại giá lịch sử. | Confirmed |
| INV-D52 | Khối giao hàng mở rộng/thu gọn; trường chi tiết chờ ảnh. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D53 | Lịch sử giao hàng chỉ đọc, thời gian, mã vận đơn, người tạo, trạng thái. | Confirmed |
| INV-D54 | Hủy Pending chính sách tồn, thanh toán, công nợ, giao hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D55 | Sao chép giao dịch mới từ khách và hàng; không sao chép mã hóa đơn, thanh toán, vận đơn cũ. | Confirmed |
| INV-D56 | Chỉnh sửa chờ màn tạo hóa đơn để chốt trường theo trạng thái. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D57 | Lưu chỉ trường được phép sửa, kiểm quyền và audit. | Confirmed |
| INV-D58 | Trả hàng liên kết hóa đơn gốc; giới hạn lượng theo module Trả hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D59 | In trong phạm vi; mẫu Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D60 | Tạo QR Pending mục đích, dữ liệu và hành vi. | Có phần Pending; không bật khi thiếu hợp đồng |

## 12. Nhắc lại và phụ thuộc

| ID | Nội dung nhắc lại |
|---|---|
| REM-ORD-001 | Đặt hàng: BOOK-001 đã phân tích; BOOK-002/003 chờ ảnh, quay lại trước Final Review Đơn hàng. |
| REM-ORD-002 | Đóng — Lịch sử thanh toán ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
| REM-ORD-003 | Đóng — Lịch sử chiết khấu ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
| REM-ORD-004 | + Tạo mới: đã có hai mode, còn Bán nhanh và thanh toán Pending. |
| REM-ORD-005 | Menu ba chấm toolbar chưa có ảnh. |
| REM-ORD-006 | Khối giao hàng mở rộng chưa có ảnh. |

Phụ thuộc thêm: RBAC; nguồn khách và địa chỉ; giá bán/bảng giá snapshot; SKU; giao hàng; thanh toán/Sổ quỹ; quy tắc giảm giá, thuế, phí, hủy/trả hàng; mẫu xuất/in, QR; technical design và kiểm thử. Không đánh dấu hoàn tất module Đơn hàng. Chưa chạy ứng dụng.

## 13. Acceptance Criteria và Test Cases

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

Các ca trên chưa chạy; trường hợp blocked không được xem là pass.

## 14. Thay đổi phạm vi v1.0.1

02/12/2026: người dùng yêu cầu bỏ hai tab Lịch sử thanh toán/Lịch sử chiết khấu, thay thế D44–46; giữ D47 về RBAC và dữ liệu tài chính/audit. Không thay các nghiệp vụ danh sách khác. Đặt hàng vẫn Pending.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
