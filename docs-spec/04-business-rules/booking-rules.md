# BR-BOOK — Đặt hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Quy tắc | Đặc tả | Quyết định |
|---|---|---|---|
| BR-BOOK-01 | Không trừ tồn | Mọi thao tác trên bản thân phiếu đặt (tạo/sửa/hủy/kết thúc/copy/gộp tương lai) không phát sinh tồn, giá vốn, định giá hoặc thẻ kho. | 40–43,47 |
| BR-BOOK-02 | Nhu cầu và khả dụng | KH đặt là nhu cầu riêng, không giữ hàng. Khả dụng không trừ KH đặt. Nếu tồn vật lý đã biết, hiển thị max(0, tồn quy đổi theo đơn vị bán) trong phạm vi chưa có cơ chế giữ nào khác; tồn âm hiển thị riêng. KH đặt chưa có nguồn hiển thị chưa có dữ liệu; không giả 0. | 43–46 |
| BR-BOOK-03 | Đặt vượt tồn | Cảnh báo tham khảo; không cấm tạo chỉ do vượt tồn. Không suy ra quyền hoàn thành hóa đơn từ phiếu đặt. | 46–47 |
| BR-BOOK-04 | Không doanh thu order-only | Tiền nhận trước là chứng từ trả trước, chưa ghi doanh thu bán hàng chỉ từ phiếu đặt. BR-REV chỉ ghi phần tiền hàng đủ điều kiện khi phân bổ vào hóa đơn; không thu/cộng trùng. | 48–52 |
| BR-BOOK-05 | Trạng thái độc lập | Trạng thái phiếu và thanh toán độc lập; không tự chuyển Hoàn thành khi trả đủ. Chuyển trạng thái chưa chốt không bật. | 14,32,50 |
| BR-BOOK-06 | Tiền thực nhận | Chỉ ghi tài chính khi xác nhận tiền thật, liên kết chứng từ. Hoàn tiền/cancel/merge có tiền chưa triển khai. | 49–53,56–57 |
| BR-BOOK-07 | Snapshot giá | Giữ bảng giá/giá bán tại thời điểm phiếu; không tự tái giá do bảng giá đổi; quy tắc xử lý đơn và đổi giá còn mở. | 33,37 |
| BR-BOOK-08 | Bảo toàn lịch sử | Người tạo bất biến; lịch sử thanh toán chỉ đọc; sửa ghi chú theo quyền/audit. | 28,36,38–39 |
| BR-BOOK-09 | Quyền và phạm vi | Kiểm quyền cả UI/API, không bật hành vi Pending; không xuất dữ liệu ngoài quyền; loại kênh/đối tác. | 10–11,21,27,63 |
| BR-BOOK-10 | Tập kết quả | AND giữa nhóm, OR trong nhóm nhiều chọn (kế thừa Hóa đơn); không nhân bản phiếu vì trùng dòng hàng; xuất chọn hoặc lọc. | 06–07,14–24,61 |
| BR-BOOK-11 | Cấu hình cá nhân | Sao, cột lưu theo tài khoản; luôn ≥1 cột; giữ selection qua trang. | 04–09 |
| BR-BOOK-12 | Thao tác bản sao | Sao chép chỉ dữ liệu hàng/khách vào phiếu mới; không dùng lại chứng từ tài chính; chi tiết khởi tạo chờ BOOK-002. | 58–60 |

## Quyết định gốc

### A. Danh sách và thao tác chung

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D01 | Phân chia đặc tả | BOOK-001 danh sách/chi tiết; BOOK-002 tạo phiếu; BOOK-003 xử lý đơn. Hai màn sau chờ ảnh. | Đã xác nhận |
| BOOK-D02 | Sắp xếp | Ngày tạo mới nhất trước. | Đã xác nhận |
| BOOK-D03 | Phân trang | 20 mặc định, tùy chọn 10/20/50/100. | Đã xác nhận |
| BOOK-D04 | Đánh dấu sao | Theo tài khoản, không ảnh hưởng người khác. | Đã xác nhận |
| BOOK-D05 | Sao tiêu đề | Lọc các phiếu đã đánh dấu. | Đã xác nhận |
| BOOK-D06 | Checkbox | Xuất dữ liệu; chọn phiếu gộp chỉ khi nghiệp vụ gộp được chốt. | Đã xác nhận |
| BOOK-D07 | Selection | Giữ khi chuyển trang; xóa khi đổi lọc/tìm kiếm. | Đã xác nhận |
| BOOK-D08 | Inline | Chỉ mở một phiếu tại một thời điểm. | Đã xác nhận |
| BOOK-D09 | Cấu hình cột | Theo tài khoản; tối thiểu một cột; khôi phục mặc định. | Đã xác nhận |
| BOOK-D10 | Cột không làm | Loại Kênh bán và Đối tác giao hàng. | Đã xác nhận |
| BOOK-D11 | Bánh răng/trợ giúp | Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |

### B. Bộ lọc và tìm kiếm

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D12 | Thời gian | Mặc định Tháng này, lọc theo ngày đặt. | Đã xác nhận |
| BOOK-D13 | Bộ lọc ngày | Dùng chung FT-COMMON-001 và tùy chỉnh. | Đã xác nhận |
| BOOK-D14 | Trạng thái | Chọn nhiều; danh sách đầy đủ và vòng đời chờ BOOK-003. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D15 | Không chọn trạng thái | Hiện tất cả. | Đã xác nhận |
| BOOK-D16 | Thời gian giao hàng | Mặc định Toàn thời gian; nguồn thời gian chính xác Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D17 | Khu vực | Nguồn địa chỉ dùng chung Khách hàng. | Đã xác nhận |
| BOOK-D18 | Phương thức thanh toán | Tiền mặt, chuyển khoản trong phạm vi đầu. | Đã xác nhận |
| BOOK-D19 | Nhân viên | Người tạo và Người nhận đặt độc lập, chọn nhiều. | Đã xác nhận |
| BOOK-D20 | Nhân viên ngừng hoạt động | Vẫn hiện trong lọc lịch sử, có nhãn. | Đã xác nhận |
| BOOK-D21 | Bộ lọc không làm | Loại Kênh bán và Đối tác giao hàng. | Đã xác nhận |
| BOOK-D22 | Tìm nhanh | Theo mã phiếu đặt. | Đã xác nhận |
| BOOK-D23 | Tìm nâng cao | 7 trường: mã đặt, mã/tên hàng, mã/tên/điện thoại khách, mã hóa đơn, mã vận đơn, ghi chú, ghi chú hàng. | Đã xác nhận |
| BOOK-D24 | Quy tắc tìm | Dùng chung Hóa đơn: AND giữa trường, OR trong nhóm mã/tên/điện thoại; không phân biệt hoa thường, tiếng Việt không dấu; thu gọn giữ điều kiện. | Đã xác nhận |
| BOOK-D25 | Số ngày chờ | Giữ cột, công thức Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |

### C. Chi tiết

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D26 | Tab | Giữ Thông tin và Lịch sử thanh toán của Đặt hàng. | Đã xác nhận |
| BOOK-D27 | Trường không làm | Loại Chi nhánh và Kênh bán trong chi tiết. | Đã xác nhận |
| BOOK-D28 | Người tạo | Hệ thống ghi, bất biến. | Đã xác nhận |
| BOOK-D29 | Người nhận đặt | Chỉnh sửa theo trạng thái và quyền. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D30 | Dự kiến giao | Được để trống. | Đã xác nhận |
| BOOK-D31 | Ngày đặt | Quy tắc sửa chờ BOOK-002. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D32 | Trạng thái | Chỉ chuyển hợp lệ, chưa chốt sơ đồ chuyển. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D33 | Bảng giá | Lưu bảng giá và giá bán lịch sử. | Đã xác nhận |
| BOOK-D34 | Điều hướng | Mã hàng/khách mở chi tiết tương ứng nếu có quyền. | Đã xác nhận |
| BOOK-D35 | Số lượng x/y | Ý nghĩa chính xác Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D36 | Ghi chú | Chỉnh sửa theo quyền, audit. | Đã xác nhận |
| BOOK-D37 | Tiền và giảm giá | Tái sử dụng công thức Hóa đơn. | Đã xác nhận |
| BOOK-D38 | Lịch sử thanh toán | Chỉ đọc lịch sử chứng từ. | Đã xác nhận |
| BOOK-D39 | Mã phiếu thu | Mở chứng từ nếu có quyền. | Đã xác nhận |

### D. Tồn kho và tài chính

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D40 | Tạo phiếu | Không đổi tồn kho. | Đã xác nhận |
| BOOK-D41 | Sửa/hủy/kết thúc | Không điều chỉnh tồn trực tiếp. | Đã xác nhận |
| BOOK-D42 | Giá vốn và giá trị tồn | Không đổi. | Đã xác nhận |
| BOOK-D43 | Giữ hàng | Không giữ hoặc khóa tồn. | Đã xác nhận |
| BOOK-D44 | Tổng KH đặt | Theo dõi nhu cầu chưa xử lý riêng; công thức theo trạng thái Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D45 | Có thể bán | Không trừ lượng khách đặt khỏi tồn có thể bán. | Đã xác nhận |
| BOOK-D46 | Đặt vượt tồn | Cho phép, cảnh báo tham khảo. | Đã xác nhận |
| BOOK-D47 | Xuất kho | Chỉ theo nghiệp vụ hóa đơn liên quan; giao hàng còn Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D48 | Doanh thu | Phiếu đặt đơn thuần không ghi nhận doanh thu bán hàng. | Đã xác nhận |
| BOOK-D49 | Trả trước | Cho phép đặt cọc một phần hoặc trả trước toàn bộ. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D50 | Trạng thái thanh toán | Độc lập trạng thái đơn. | Đã xác nhận |
| BOOK-D51 | Tiền thực nhận | Tạo chứng từ tài chính liên kết khi đã xác nhận nhận tiền. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D52 | Phân bổ tiền cọc | Chuyển sang hóa đơn không thu/tạo phiếu thu trùng. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D53 | Hoàn tiền cọc | Chi tiết Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |

### E. Thao tác

| ID | Nội dung | Quyết định | Tình trạng thực thi |
|---|---|---|---|
| BOOK-D54 | + Đặt hàng | Chờ ảnh BOOK-002. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D55 | Xử lý đơn hàng | Chờ ảnh BOOK-003. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D56 | Gộp đơn | Điều kiện và nghiệp vụ Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D57 | Hủy | Chính sách tiền đã nhận/hóa đơn liên kết Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D58 | Sao chép | Phiếu mới từ hàng và khách; không sao chép giao dịch tài chính. | Đã xác nhận |
| BOOK-D59 | Lưu | Chỉ các trường được phép. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D60 | Kết thúc | Ý nghĩa, điều kiện Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D61 | Xuất file | Excel/CSV, chọn dòng hoặc toàn bộ tập lọc. | Đã xác nhận |
| BOOK-D62 | In | Trong phạm vi; mẫu Pending. | Đã xác nhận; chi tiết/phụ thuộc mở |
| BOOK-D63 | Phân quyền | Tách xem, tạo, sửa, xử lý, hủy, gộp và nhận tiền. | Đã xác nhận; chi tiết/phụ thuộc mở |


[Xem đặc tả](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md).

## BOOK-D64–115 — quyết định bổ sung ngày 03/12/2026

| ID | Nội dung | Quyết định xác nhận |
|---|---|---|
| BOOK-D64 | Giao diện | Tái sử dụng giao diện Tạo hóa đơn. |
| BOOK-D65 | Ba chế độ | Hỗ trợ Bán nhanh, Bán thường, Bán giao hàng; chỉ Bán nhanh được quan sát trong 5 ảnh. |
| BOOK-D66 | Tab | Tên tab đặt hàng màu cam, phân biệt tab hóa đơn. |
| BOOK-D67 | Nhiều tab | Mở đồng thời nhiều phiếu đặt và hóa đơn; dữ liệu độc lập. |
| BOOK-D68 | Tìm kiếm | F3 tìm hàng và F4 tìm khách dùng chung. |
| BOOK-D69 | Dòng hàng | Kế thừa thêm, sửa, xóa, tách dòng và quy đổi đơn vị. |
| BOOK-D70 | Bảng giá | Tái sử dụng quy tắc hiệu lực và phạm vi của Thiết lập giá. |
| BOOK-D71 | Giảm giá | Giảm giá hàng hóa và toàn phiếu theo VND hoặc %. |
| BOOK-D72 | Người nhận đặt | Mặc định nhân viên hiện tại; chọn nhân viên đang hoạt động. |
| BOOK-D73 | Người tạo | Hệ thống ghi tự động, bất biến. |
| BOOK-D74 | Kênh bán | Không hiển thị ở tạo và xử lý phiếu đặt. |
| BOOK-D75 | Thời gian giao | Ngày giờ dự kiến, không bắt buộc. |
| BOOK-D76 | Ghi chú | Ghi chú từng dòng và toàn phiếu. |
| BOOK-D77 | Khách lẻ | Cho phép không có hồ sơ khách; giao hàng phải có thông tin người nhận. |
| BOOK-D78 | Điều kiện lưu | Ít nhất một dòng hàng, số lượng và giá hợp lệ. |
| BOOK-D79 | Mã đặt hàng | Sinh duy nhất khi lưu thành công; bất biến. |
| BOOK-D80 | Trạng thái | Ban đầu Phiếu tạm, độc lập tình trạng thanh toán. |
| BOOK-D81 | Kho | Không trừ tồn, không giữ hàng; đặt vượt tồn có cảnh báo. |
| BOOK-D82 | Tiền cọc | Không cọc, cọc một phần hoặc trả trước toàn bộ. |
| BOOK-D83 | Phương thức | Tiền mặt, chuyển khoản. |
| BOOK-D84 | Tiền khách đưa | Phân biệt số đưa và số thực giữ lại. |
| BOOK-D85 | Tiền thừa | Tiền mặt đưa vượt số cần thu thì tính tiền trả lại. |
| BOOK-D86 | Giới hạn | Số tiền giữ lại không vượt giá trị phiếu. |
| BOOK-D87 | Chuyển khoản vượt | Pending, không tự ghi tiền dư thành công nợ. |
| BOOK-D88 | Phiếu thu | Chỉ tạo khi thực nhận, liên kết phiếu đặt. |
| BOOK-D89 | Lịch sử | Hiển thị chứng từ hợp lệ trong tab Lịch sử thanh toán. |
| BOOK-D90 | Doanh thu | Trả trước của phiếu đặt chưa là doanh thu bán hàng. |
| BOOK-D91 | Tài khoản ngân hàng | Dùng chung Hóa đơn; form chi tiết vẫn Pending. |
| BOOK-D92 | Tiền đã thu | Không sửa trực tiếp lịch sử; điều chỉnh và hoàn tiền Pending. |
| BOOK-D93 | Xử lý đơn hàng | Mở tab phiếu đã lưu với mã đặt hàng. |
| BOOK-D94 | Khôi phục dữ liệu | Nạp hàng, giá, giảm giá, khách, ghi chú và tiền đã trả. |
| BOOK-D95 | Lưu | Chỉ cập nhật phiếu, không tạo hóa đơn. |
| BOOK-D96 | Giá lịch sử | Giữ giá đã lưu, không tự tái giá. |
| BOOK-D97 | Sửa đơn chưa xuất hóa đơn | Cho sửa hàng, số lượng, giảm giá nếu có quyền. |
| BOOK-D98 | Giảm giá trị dưới tiền đã nhận | Chặn lưu đến khi có nghiệp vụ hoàn tiền. |
| BOOK-D99 | Đổi khách | Chỉ cho nếu chưa có giao dịch tài chính hoặc hóa đơn liên kết; ngoài phạm vi này Pending. |
| BOOK-D100 | Đơn xử lý một phần | Phần đã chuyển bất biến; sửa phần còn lại Pending. |
| BOOK-D101 | Tạo hóa đơn | Mở thêm tab hóa đơn mới, giữ tab đặt. |
| BOOK-D102 | Liên kết | Lưu tham chiếu phiếu đặt và dòng gốc. |
| BOOK-D103 | Dữ liệu kế thừa | Khách, hàng, lượng, giá, giảm giá, ghi chú, thông tin giao phù hợp. |
| BOOK-D104 | Trả trước | Áp dụng khoản đã nhận còn chưa phân bổ. |
| BOOK-D105 | Không thu trùng | Không tạo phiếu thu cho khoản đã nhận ở phiếu đặt. |
| BOOK-D106 | Còn phải thu | Giá trị hóa đơn trừ trả trước được phân bổ và thanh toán hợp lệ. |
| BOOK-D107 | Hóa đơn đang lập | Chưa ảnh hưởng kho hoặc lượng đơn đã xử lý. |
| BOOK-D108 | Đóng tab hóa đơn nháp | Không đổi phiếu đặt hay khoản đã nhận. |
| BOOK-D109 | Giới hạn lượng | Chỉ chuyển lượng hợp lệ chưa xử lý; không vượt lượng đặt. |
| BOOK-D110 | Xử lý từng phần | Nhiều hóa đơn, phân bổ giảm giá/cọc và trạng thái Pending; trước mắt chuyển toàn bộ phần chưa xử lý. |
| BOOK-D111 | Trạng thái | Bán tại shop xử lý đủ thì Hoàn thành; giao hàng chờ vòng đời. |
| BOOK-D112 | Tính nhất quán | Liên kết phiếu, hóa đơn, phân bổ, tồn kho theo sự kiện tương ứng nhất quán, chống gửi trùng. |
| BOOK-D113 | In | Mở giao diện in sau ghi nhận hóa đơn thành công. |
| BOOK-D114 | Hủy/lỗi in | Không hủy hóa đơn; cho in lại từ danh sách. |
| BOOK-D115 | Phân quyền | Tách lập phiếu, chỉnh sửa, nhận tiền, xử lý đơn và tạo hóa đơn. |

| BR | Hợp đồng | Quyết định |
|---|---|---|
| BR-BOOK-13 | Workspace dùng chung, tab độc lập; không Kênh bán/đối tác ở Đặt hàng. | 64–77 |
| BR-BOOK-14 | Lưu có ít nhất một dòng hợp lệ, mã tự sinh, Phiếu tạm, kho trung lập. | 78–81 |
| BR-BOOK-15 | Cọc hợp lệ 0..V; tách đưa/giữ/thừa, chỉ lập chứng từ thực nhận; bank vượt mức/hoàn tiền Pending. | 82–92 |
| BR-BOOK-16 | Sửa có quyền trước chuyển; không tái giá; không hạ V dưới tiền đã nhận; không đổi khách có tài chính/liên kết. | 93–100 |
| BR-BOOK-17 | Tab hóa đơn nháp giữ nguồn; tham chiếu dòng, không tiêu thụ lượng/cọc trước ghi nhận. | 101–110 |
| BR-BOOK-18 | Toàn bộ phần chưa xử lý, cap nguồn; thanh toán và phân bổ một lần; bán tại shop xử lý đủ thì Hoàn thành; giao hàng Pending. | 104–112 |
| BR-BOOK-19 | In sau thành công, hủy in không rollback; tách quyền. | 113–115 |

Các nhãn cũ trong D01/54/55 về chờ ảnh là lịch sử vòng 1, đã giải quyết bằng BOOK-002/003. D14/31/35/53/56/57/60 vẫn chưa đầy đủ. Chi tiết tại [BOOK-002](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md), [BOOK-003](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md).

## Vận đơn — SHIP-D04–07,73–74

Phiếu đặt không sinh vận đơn giao đi; chỉ hóa đơn giao hàng được ghi nhận thành công sinh vận đơn. Phiếu đặt vẫn không giữ hoặc trừ kho. Mốc xuất kho giao hàng đã chốt Đã lấy hàng (DEL-D54). [BR-SHIP](shipment-rules.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

Form thêm khách không nhóm, khách inactive không đặt mới; giữ xử lý đơn cũ. Không thay đổi tồn kho của đặt hàng hoặc quy tắc cọc.

Nguồn chuẩn: customer-rules.md (BR-CUS).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Tiền cọc thật sinh một phiếu thu; chuyển hóa đơn phân bổ, không thu lại. Hoàn cọc sinh chi khi thực trả và nguồn đủ điều kiện; hủy đơn có cọc, dư cọc, partial conversion, cutoff Pending. Đặt hàng vẫn không giữ/trừ kho. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Nút Thêm khách ở ô tìm khách của Bán hàng và Đặt hàng chỉ khi có `customer.create`. Dùng đúng form/API khách hàng ở chế độ rút gọn với tên, SĐT và trường bắt buộc theo thiết lập; điền sẵn từ tìm kiếm không kết quả. Cho chọn khách đã có khi cảnh báo trùng hoặc tiếp tục tạo mới. Lưu xong chọn khách vào đơn, giữ giỏ, giảm giá, ghi chú và tab; mất mạng gửi lại không sinh thêm hồ sơ.
