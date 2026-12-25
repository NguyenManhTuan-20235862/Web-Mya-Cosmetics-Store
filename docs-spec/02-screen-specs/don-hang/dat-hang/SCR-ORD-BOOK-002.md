# SCR-ORD-BOOK-002 — Tạo phiếu đặt hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0 giới hạn — 03/12/2026.  
**Trạng thái:** yêu cầu nghiệp vụ đã xác nhận; không production-ready. Không có ca kiểm thử ứng dụng được thực thi.  
**Nguồn:** ảnh người dùng gửi và 52 quyết định BOOK-D64–115; kế thừa BOOK-D01–63. Hành vi KiotViet chưa quan sát được không coi là đã kiểm chứng.

## 1. Mục đích và điều hướng
Từ danh sách Đặt hàng chọn + Đặt hàng; mở workspace bán hàng với tab loại đặt hàng, nhãn cam (ảnh 1: Đặt hàng 2). Nút chính ĐẶT HÀNG thay cho THANH TOÁN. Không dùng lại hành động posting hóa đơn khi lưu phiếu. Các tab hóa đơn và đặt hàng mở đồng thời; mỗi tab có model dữ liệu riêng, không rò khách, giá hoặc tiền qua tab khác. Ba chế độ dùng chung thành phần với INV-002; ảnh chỉ xác minh bố cục Bán nhanh, hai chế độ còn lại là yêu cầu tùy biến được xác nhận. Không triển khai kênh bán hay đối tác giao hàng trên phiếu đặt. Khôi phục tab sau reload chưa chốt.

## 2. Thành phần và trạng thái UI
| Vùng | Thành phần | Hành vi |
|---|---|---|
| Thanh trên | F3, tab, nút +, đóng tab | Tìm mã/tên/barcode dùng chung; tab độc lập; cảnh báo khi đóng nháp có thay đổi theo Hóa đơn. |
| Hàng hóa | Mã, tên, số lượng, giá, thành tiền, dấu +, menu, xóa | Thêm, sửa lượng, tách dòng, ghi chú, quy đổi SKU vật lý; giá chỉnh theo quyền. |
| Khách | F4, + thêm khách | Form khách dùng chung; khách lẻ được phép; giao hàng cần thông tin người nhận. |
| Nhân viên | Người nhận đặt, ngày giờ | Mặc định người hiện tại, chọn nhân viên hoạt động; người tạo tự ghi và bất biến. Quyền sửa ngày đặt chưa chốt. |
| Tổng kết | Tổng tiền hàng, giảm giá, khách cần trả | Tính tự động; lưu tổng nghĩa vụ và phần còn phải thu riêng. |
| Tiền | Tài khoản ngân hàng, tiền đưa, tiền thừa | Tiền mặt/chuyển khoản; tài khoản dùng chung. Hình ảnh không chứng minh popup nhận tiền hoặc trường tiền đưa. |
| Giao hàng | Thời gian giao hàng | Ngày giờ dự kiến tùy chọn; không tự sinh vận đơn khi lưu đặt. |
| Cuối màn | Ghi chú đơn hàng, ĐẶT HÀNG | Lưu phiếu, không tạo hóa đơn hay xuất kho. |

Trạng thái: trống (chưa đủ điều kiện lưu), đang lập (chỉnh sửa theo quyền), đang lưu (khóa gửi lặp), thành công (mã DH duy nhất, Phiếu tạm), lỗi (không coi là đã ghi nhận; giữ dữ liệu để thử lại theo cơ chế dùng chung). Chỉ xác nhận tiền thật khi có chứng từ; nhập giá trị tiền không tự xác nhận chuyển khoản. Cách xác nhận bank và form chi tiết Pending.

## 3. Dữ liệu và kiểm tra
- Phiếu: ID nội bộ, mã DH, người tạo/nhận đặt, khách hoặc khách lẻ, ngày đặt, ngày dự kiến giao tùy chọn, bảng giá, ghi chú, trạng thái nghiệp vụ và thanh toán độc lập. Không phát sinh giữ hàng. Ngày đặt và khả năng sửa ngày Pending.
- Dòng: ID dòng, SKU/đơn vị, hệ số quy đổi snapshot, số lượng dương đúng độ chính xác đơn vị, đơn giá hợp lệ (0 hợp lệ hoặc xác nhận theo quyền như Hóa đơn), giảm giá, ghi chú, thành tiền. Cùng SKU có thể có nhiều dòng; không gộp mất khác biệt giá/ghi chú. Tồn kho chỉ để cảnh báo, không chặn đặt vượt tồn. 
- Giá: Bảng giá chung mặc định; bảng giá phụ theo hợp đồng hiệu lực và phạm vi, đổi bảng giá yêu cầu xác nhận theo INV-002. Lưu snapshot giá gốc/thực tế và giảm giá. Không tự đổi giá lịch sử.
- Tối thiểu một dòng hợp lệ; số lượng, đơn giá, giảm giá theo hợp đồng Hóa đơn. Không bắt buộc hồ sơ khách cho phiếu đặt; thông tin người nhận bắt buộc nếu chọn giao. Chi tiết địa chỉ/kiện hàng và phí giao chưa có hợp đồng đầy đủ.

## 4. Công thức tiền hàng và nhận trước
Áp dụng hợp đồng INV-002: thành tiền dòng = lượng × giá bán thực tế sau giảm giá dòng; tổng tiền hàng = tổng thành tiền; giảm giá toàn phiếu (VND hoặc %) không âm và không vượt tổng đủ điều kiện; giá trị phiếu = tổng tiền hàng − giảm giá toàn phiếu, cộng khoản thu nếu được chốt riêng. Độ chính xác VND theo quy tắc Hóa đơn; phân bổ theo tỷ trọng và phần dư đảm bảo tổng khớp. Không tự bật phí/thuế chưa được chốt.

Gọi V là tổng nghĩa vụ phiếu, P là tiền thực nhận hợp lệ lũy kế đã giữ lại, R = V − P (0 ≤ P ≤ V). Với tiền mặt đưa T cho lần thu, số cần thu đã chọn A không vượt R trước lần thu; tiền thừa = max(0,T − A), thực giữ = min(T,A). Việc chọn A và xác nhận khoản thiếu/cash popup là diễn giải kỹ thuật đề xuất, không thay quy tắc cho phép cọc một phần; không tự phát sinh khoản thu chỉ từ ô nhập. Chuyển khoản vượt mức Pending, chặn xử lý tự động. Phiếu không tiền không phát sinh phiếu thu; có tiền thực nhận tạo chứng từ liên kết đúng một lần cho khoản đó; khoản cọc chưa là doanh thu bán hàng. Không sửa trực tiếp chứng từ đã ghi, hoàn tiền/điều chỉnh Pending.

| Ví dụ V | Tiền giữ | Còn phải trả | Tác động kho / doanh thu |
|---:|---:|---:|---|
| 303.300 | 0 | 303.300 | Không / không |
| 303.300 | 100.000 | 203.300 | Không / không |
| 303.300 | 303.300 | 0 | Không / không |

Ví dụ tiền mặt đưa 350.000 để trả đủ 303.300: tiền thừa 46.700, thực giữ 303.300. Không ghi 350.000 thành tiền thu. Trạng thái vẫn Phiếu tạm dù trả đủ. Tab Lịch sử thanh toán của BOOK-001 chỉ đọc chứng từ hợp lệ; không tái mở tab tài chính đã loại khỏi Hóa đơn.

## 5. Luồng và xử lý lỗi
1. Mở tab Đặt hàng → chọn mode, hàng, khách, ngày giao nếu cần → tính tiền → xác nhận khoản thực thu nếu có → ĐẶT HÀNG.
2. Kiểm quyền và dữ liệu; thiếu hàng, số âm hoặc giảm quá mức, thiếu người nhận khi giao: không lưu. Đặt vượt tồn cảnh báo nhưng không chặn theo D81.
3. Khi lưu thành công, sinh mã phiếu và trạng thái Phiếu tạm; chỉ ghi giao dịch tài chính đã xác nhận. Không ghi tồn, giá vốn, thẻ kho, giá trị tồn, không giảm Có thể bán, không tạo doanh thu.
4. Thất bại hoặc gửi lặp: không ghi nhận trùng khoản thu/mã phiếu; giữ nháp và báo lỗi. Giao thức giao dịch, idempotency và khôi phục còn là thiết kế kỹ thuật cần nghiệm thu.

## 6. Quyết định truy vết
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

## 7. Phụ thuộc và giới hạn
Form ngân hàng, QR, xác nhận chuyển khoản, hoàn tiền cọc, điều chỉnh thu, trạng thái đầy đủ, mẫu in/export, phục hồi tab, phí giao, RBAC và Sổ quỹ còn mở. Không tự động giảm tồn ở bất kỳ thao tác đặt hàng nào. Không bật nghiệp vụ chưa chốt. Xem BOOK-003 về chuyển sang hóa đơn; các quyết định và test liên quan được lưu trong booking-rules và booking-ac-tc.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

Popup thêm nhanh dùng cùng Customer ID/validation, loại nhóm khách; không thay đổi quy tắc tồn kho/đặt cọc.

Nguồn chuẩn: ../../../04-business-rules/customer-rules.md (BR-CUS).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Nút Thêm khách ở ô tìm khách của Bán hàng và Đặt hàng chỉ khi có `customer.create`. Dùng đúng form/API khách hàng ở chế độ rút gọn với tên, SĐT và trường bắt buộc theo thiết lập; điền sẵn từ tìm kiếm không kết quả. Cho chọn khách đã có khi cảnh báo trùng hoặc tiếp tục tạo mới. Lưu xong chọn khách vào đơn, giữ giỏ, giảm giá, ghi chú và tab; mất mạng gửi lại không sinh thêm hồ sơ.
