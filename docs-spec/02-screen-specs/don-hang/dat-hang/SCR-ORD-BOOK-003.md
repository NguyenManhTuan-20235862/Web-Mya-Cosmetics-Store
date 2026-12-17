# SCR-ORD-BOOK-003 — Xử lý đơn hàng và tạo hóa đơn

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0 giới hạn — 03/12/2026.  
**Trạng thái:** yêu cầu nghiệp vụ đã xác nhận; không production-ready. Không có ca kiểm thử ứng dụng được thực thi.  
**Nguồn:** ảnh người dùng gửi và 52 quyết định BOOK-D64–115; kế thừa BOOK-D01–63. Hành vi KiotViet chưa quan sát được không coi là đã kiểm chứng.

## 1. Mục đích và phạm vi
Từ inline BOOK-001 chọn Xử lý đơn hàng, mở tab phiếu đã lưu. Bấm LƯU để cập nhật phiếu, hoặc TẠO HÓA ĐƠN để mở thêm tab hóa đơn mới; không thay thế tab nguồn. Ảnh 2–5 xác minh luồng bán nhanh, không chứng minh vòng đời giao hàng hoặc xử lý từng phần. Phiên bản đầu chỉ chuyển toàn bộ lượng chưa xử lý; không mở chức năng nhiều hóa đơn từng phần, gộp đơn, kết thúc hoặc hủy có tài chính khi chưa chốt.

## 2. Bố cục và dữ liệu
| Thành phần | Quy tắc |
|---|---|
| Tab mã DH | Nạp dữ liệu đã lưu, không sinh phiếu mới khi mở. |
| Dòng hàng | Mã, tên, số lượng, giá và thành tiền; giữ giá snapshot, ghi chú, đơn vị. |
| Panel | Người nhận đặt, khách, tổng tiền, giảm giá, đã trả, còn phải trả, ngày dự kiến giao. Không hiển thị kênh bán hay đối tác. |
| LƯU | Chỉ cập nhật phiếu theo quyền và trạng thái; không tạo hóa đơn. |
| TẠO HÓA ĐƠN | Mở tab hóa đơn nháp có tham chiếu phiếu và dòng gốc; giữ tab nguồn. |
| Tab hóa đơn | Dùng chung INV-002; khách, hàng, giá, giảm giá, ghi chú, giao hàng phù hợp, tiền trả trước. |
| THANH TOÁN | Ghi nhận hóa đơn tại sự kiện hợp lệ của mode; sau thành công mở in. |

Ảnh 3 có `/2`, `/3` dưới số lượng. Không coi đây là bằng chứng về ý nghĩa mẫu số; semantics hiển thị x/y tiếp tục Pending. Hợp đồng nguồn nội bộ phải quản lý lượng đặt, lượng đã chuyển hợp lệ, lượng còn chưa chuyển; không cần đợi biết mẫu x/y để chống vượt lượng.

## 3. Chỉnh sửa phiếu nguồn
- Đơn chưa xuất hóa đơn: người có quyền được sửa hàng, lượng, giảm giá; giá đã lưu không tự tái giá. Đổi khách chỉ khi không có giao dịch tài chính và không có hóa đơn liên kết. Người tạo/mã phiếu bất biến. Ghi chú audit theo BOOK-001.
- Khi V mới thấp hơn số tiền đã nhận: chặn lưu, không tự hoàn tiền, không tạo công nợ âm. Khoản đã thu là dữ liệu từ chứng từ hợp lệ, không phải ô được phép ghi đè lịch sử. 
- Phần đã chuyển sang hóa đơn không được sửa; chỉnh phần còn lại, nhiều hóa đơn từng phần Pending. Không cho sửa trạng thái tùy ý. Chưa chốt hành vi khi có sửa chưa lưu lúc tạo hóa đơn; đề xuất yêu cầu lưu và kiểm phiên bản nguồn trước khi chuyển, chưa coi là quyết định riêng được xác nhận.
- LƯU không ảnh hưởng kho hoặc doanh thu. Lỗi giữ dữ liệu, không ghi một phần. Kiểm quyền cả UI/API; kiểm phiên bản/concurrency là yêu cầu kỹ thuật cần nghiệm thu.

## 4. Tạo và hoàn thành hóa đơn liên kết
1. Kiểm tra quyền xử lý và tạo hóa đơn, nguồn tồn tại, lượng chưa chuyển hợp lệ >0; không mở luồng đã xử lý hết. Khả năng chuyển từ các trạng thái khác Phiếu tạm chưa được chốt đầy đủ.
2. Mở tab hóa đơn mới chứa ID phiếu và dòng nguồn, các snapshot giá/giảm, khách, lượng chưa xử lý, ghi chú, địa chỉ nếu phù hợp. Không tái giá tự động; không sao chép chứng từ thành khoản thu mới. Thay đổi hàng/giá riêng ở hóa đơn liên kết và cách xử lý sai biệt nguồn chưa chốt; không cho vượt lượng nguồn hoặc bật luồng không xác định.
3. Nháp không thay đổi tồn, lượng đã xử lý, trạng thái nguồn hoặc số dư cọc; đóng tab nháp không thay đổi phiếu đặt. Nhiều tab cùng nguồn không phải nhiều quyền tiêu thụ cọc/lượng. Khi ghi nhận, kiểm lại lượng và cọc còn lại; kết quả cũ được trả về nếu gửi trùng, không ghi nhận lần nữa. Cơ chế khóa/phiên bản/idempotency cụ thể cần thiết kế.
4. Trước mắt chỉ chuyển toàn bộ phần chưa xử lý; nếu người dùng sửa lượng thành một phần, không hoàn thành theo luồng nhiều hóa đơn chưa chốt. Kiểm cap theo dòng gốc, quy đổi lịch sử, không dựa vào tổng số hiển thị khi khác đơn vị. 
5. Khi thanh toán/ghi nhận thành công, liên kết hóa đơn với phiếu và dòng gốc, cập nhật lượng đã xử lý, phân bổ trả trước và khoản thu mới đúng một lần; với bán tại shop ghi nghiệp vụ kho tương ứng và đặt Hoàn thành nếu đã xử lý đủ. Giao hàng: hóa đơn Đang xử lý, thời điểm xuất kho và cập nhật trạng thái phiếu đặt chờ Quản lý giao hàng; không tự ghi kho tại bước tạo nháp. Các thao tác thuộc cùng sự kiện phải nhất quán, không khẳng định kỹ thuật tích hợp đã nghiệm thu.
6. Mở hộp thoại in sau thành công. Print/Cancel chỉ điều khiển in, lỗi in không hoàn tác hóa đơn; in lại từ danh sách hóa đơn. Mẫu in dùng thông tin shop, hàng, lượng, giá, giảm, tổng tiền; QR và mẫu chuẩn còn Pending. Không nhầm hóa đơn bán hàng nội bộ với hóa đơn điện tử.

## 5. Hợp đồng tài chính và dữ liệu
Gọi V là nghĩa vụ hóa đơn hợp lệ, P là khoản thực nhận còn chưa phân bổ tại nguồn, A là phần được phân bổ hợp lệ (0 ≤ A ≤ min(P,V)), N là khoản thu mới hợp lệ; còn phải thu = V − A − N, không ghi nhận âm trong luồng này. Với chuyển toàn bộ không đổi giá và không phí, A bằng cọc còn lại, N chỉ là khoản thực thu mới. Nếu khách lẻ chưa trả đủ khi lập hóa đơn tại shop thì áp dụng INV2-D120/121: không ghi công nợ ẩn danh; yêu cầu thanh toán đủ hoặc hồ sơ cụ thể theo quyền và các điều kiện đổi khách. Xử lý cọc dư do chênh giá, phí vận chuyển, phân bổ nhiều hóa đơn và hoàn tiền Pending.

| Sự kiện | Sổ quỹ | Kho | Doanh thu bán hàng |
|---|---|---|---|
| Lưu phiếu đặt không cọc | Không thu | Không đổi | Không |
| Xác nhận cọc thật P | Một chứng từ liên kết khoản P | Không đổi | Chưa ghi doanh thu |
| Mở nháp hóa đơn | Không ghi | Không đổi | Không |
| Ghi nhận hóa đơn trực tiếp đủ điều kiện | Chỉ thu mới N nếu có; phân bổ A không phải phiếu thu | Xuất theo hợp đồng Hóa đơn | Theo BR-REV, khoản đủ điều kiện chỉ tính một lần |
| Giao hàng | Thu thực nhận theo sự kiện được chốt | Thời điểm xuất Pending | COD chưa thu không là doanh thu |
| Cancel in | Không ghi thêm | Không đổi thêm | Không đổi thêm |

Ví dụ ảnh: 2×68.000 + 3×67.000 = 337.000; giảm 10% = 33.700; nghĩa vụ 303.300; đã trả 303.300; hóa đơn còn thu 0. Tiền thu lũy kế 303.300, không phải 606.600. Nếu đã nhận 100.000 thì còn 203.300; chỉ ghi phiếu thu mới nếu thực thu 203.300. BR-REV xác định cọc ghi nhận khi đã phân bổ vào đơn bán đủ điều kiện, không ở ngày chỉ nhận cọc. Kiểm thử qua kỳ phải giữ nguyên nguyên tắc này; múi giờ/cutoff, phân bổ tiền hàng/phí và COD còn cần nghiệm thu.

## 6. Quyết định truy vết
| ID | Nội dung | Quyết định xác nhận |
|---|---|---|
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

## 7. Pending và điều kiện triển khai
Gộp, Kết thúc, hủy/hoàn cọc, x/y, danh mục/vòng đời trạng thái đầy đủ, nguồn Tổng KH đặt, xử lý từng phần, phí/COD, thời điểm xuất kho giao hàng, khoản trả trước dư, chỉnh sửa hóa đơn liên kết, xác nhận bank, Sổ quỹ/RBAC/concurrency, mẫu in chuẩn. Không bật những mutation chưa chốt. Không có kiểm thử ứng dụng hay xác nhận production.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
