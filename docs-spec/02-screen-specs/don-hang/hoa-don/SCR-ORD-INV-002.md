# SCR-ORD-INV-002 — Tạo hóa đơn mới

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0.3 giới hạn (cập nhật liên module Đặt hàng) — cả ba chế độ (131/131 đề xuất xác nhận) · **Ngày:** 03/12/2026.

**Trạng thái:** Functional Baseline giới hạn; chưa production-ready. Cả ba chế độ đã phân tích; các nhánh Pending không được bật. Không triển khai nghiệp vụ tài chính chưa có quy tắc. SCR-ORD-INV-001 cập nhật phạm vi hai tab theo yêu cầu mới.

## 1. Phạm vi và nguồn

Mở từ + Tạo mới của trang Hóa đơn. Ba chế độ nằm cùng màn POS, chuyển từ thanh dưới. Ảnh gồm 13 Bán giao hàng, 10 Bán thường và 8 Bán nhanh. Phạm vi module Đơn hàng vẫn là Đặt hàng, Hóa đơn, Trả hàng, Vận đơn, Quản lý giao hàng. Đặt hàng đã phân tích BOOK-001/002/003, baseline giới hạn; Sửa chữa và menu Đối tác giao hàng ngoài phạm vi. Đối tác vận chuyển không có chức năng, nhưng không loại luồng tự giao hay vận đơn nội bộ khi phân tích module sau.

Ba mức bằng chứng: **OBSERVED** = thấy trong ảnh; **CONFIRMED** = 131 đề xuất được chấp thuận, kể cả hoãn; **PENDING** = chưa có hành vi hoặc hợp đồng nghiệp vụ, không bật. Các giải thích kỹ thuật bảo vệ dữ liệu là đề xuất, không mặc định đã chốt.

## 2. Bản đồ ảnh

- Ảnh 01: Tổng quan Bán giao hàng: 3 vùng, tab hóa đơn, F3/F4, 3 chế độ, COD, nút thanh toán, Cổng KiotViet/Tự giao hàng.
- Ảnh 02: Dropdown tìm hàng: ảnh, tên, mã, Tồn, KH đặt, số xanh 0; cuối có + Thêm mới hàng hóa; giá xanh được làm rõ ở D49; ảnh vòng 1 chỉ thấy 0.
- Ảnh 03: Tab Hóa đơn 1, dấu x, nút tròn + và mũi tên riêng; menu mũi tên có Thêm mới đặt hàng/Sửa chữa.
- Ảnh 04: Dropdown tìm Người bán, có lựa chọn hiện tại và nhân viên khác.
- Ảnh 05: Dropdown Kênh bán: Bán trực tiếp, Khác, + Thêm kênh bán.
- Ảnh 06: Tìm khách qua từ khóa, danh sách tên và mã; chưa có ảnh kết quả tìm số điện thoại.
- Ảnh 07: Modal Thêm khách hàng tab Thông tin chung, tên bắt buộc và các trường hồ sơ.
- Ảnh 08: Modal Thông tin xuất hóa đơn, loại khách, định danh thuế, địa chỉ, ngân hàng và nút Tra cứu MST.
- Ảnh 09: Panel địa chỉ lấy hàng thiếu, người nhận/điện thoại/địa chỉ, kiện và ghi chú, COD bật hiện 0.
- Ảnh 10: Tooltip/menu Ẩn đối tác giao hàng.
- Ảnh 11: Tổng tiền hàng, giảm giá, khách cần trả, ghi chú đơn.
- Ảnh 12: Popup giảm giá VND/%.
- Ảnh 13: Thanh chuyển Bán nhanh/Bán thường/Bán giao hàng; giao hàng đang chọn.

## 3. Layout, trường và hành vi

### 3.1. Khung giao dịch

Thanh đầu: F3 Tìm hàng hóa, icon quét dạng barcode chưa rõ, tab Hóa đơn 1 có x, nút tròn + và mũi tên menu riêng; icon tác vụ/undo/redo/in/menu chưa xác minh. Vòng đời tab theo D102–110; số tab tối đa, reload và phím tắt ngoài ảnh Pending. Thanh dưới: Bán nhanh, Bán thường, Bán giao hàng. Bán giao hàng được chọn trong ảnh. Ba vùng chính: hàng hóa bên trái, thông tin giao nhận giữa, shell đối tác/thanh toán bên phải. Sau khi loại chức năng đối tác, không làm mất nút Thanh toán; bố trí cuối cùng chờ UI design.

### 3.2. Hàng hóa và giá

| Thành phần | Nội dung | Trạng thái |
|---|---|---|
| Tìm hàng | F3; danh sách tên, mã, ảnh, Tồn, KH đặt, số xanh | Giá bán theo bảng giá áp dụng (D49); KH đặt Pending |
| Thêm mới hàng hóa | Action ở cuối kết quả tìm | Có trong scope; mở form dùng chung là phương án chờ chốt |
| Dòng hàng sau chọn | SKU, ĐVT, số lượng, giá, giảm giá, xóa | Bán thường đã có ảnh và D62–75; dùng chung theo D85–86; checkout UI Pending |
| Bảng giá | Kế thừa hợp đồng Thiết lập giá đã xác nhận, snapshot khi bán | Snapshot theo D118; vị trí chọn giá Pending |

Không giả định tồn 0 là bán được chỉ từ kết quả tìm; chính sách oversell của Product được bảo toàn, còn điều kiện tạo hóa đơn/giao hàng phải đối chiếu trước khi bật. KH đặt phụ thuộc Đặt hàng.

### 3.3. Người bán, kênh và khách

| Trường | Hiển thị | Điều kiện còn mở |
|---|---|---|
| Người bán | Dropdown có tìm kiếm, tên nhân viên | Nguồn nhân sự, mặc định, quyền đổi |
| Kênh bán | Dropdown Bán trực tiếp/Khác/+ Thêm kênh bán | Tạo kênh, persistence, mặc định |
| Ngày giờ | Hiển thị trên panel | Cho sửa hay không, timestamp sự kiện |
| Khách hàng | F4, tên và mã, nút + | Tìm theo số điện thoại, khách lẻ theo D120; gắn sau lưu Pending |

**Ngoại lệ đã xác nhận INV2-D16:** giữ Kênh bán ở màn tạo. INV-D28/40 vẫn loại lọc, cột và chỉnh sửa Kênh bán trên danh sách/chi tiết. Không tự mở lại các chức năng đó.

### 3.4. Modal Thêm khách hàng

Hai tab, có x, Bỏ qua, Lưu. Dùng một nguồn đặc tả khi module Khách hàng được phân tích; đây mới là hợp đồng UI tham chiếu.

| Tab | Trường | Ghi chú |
|---|---|---|
| Thông tin chung | Ảnh, mã KH, tên KH | Tên được đánh dấu bắt buộc; mã mặc định trong ảnh, sinh mã chưa chốt |
| Thông tin chung | Điện thoại, email, Facebook, ghi chú, ngày sinh, giới tính Nam/Nữ, nhóm | Kiểu dữ liệu chi tiết, unique, giới hạn và validation Pending |
| Thông tin chung | Địa chỉ chi tiết, Khu vực, Phường/Xã | Dùng nguồn địa chỉ chung khi chốt |
| Thông tin xuất hóa đơn | Cá nhân/Hộ kinh doanh hoặc Doanh nghiệp; tên người mua, tên đơn vị, mã số thuế, CCCD/CMND, hộ chiếu | Nút Tra cứu MST quan sát được; không mặc định tích hợp bên ngoài |
| Thông tin xuất hóa đơn | Email, số điện thoại, địa chỉ, Tỉnh/Thành phố, Phường/Xã, tên ngân hàng, STK | Dữ liệu nhạy cảm cần quyền riêng, không ghi log tùy tiện; điều kiện bắt buộc và quy tắc hóa đơn thuế Pending |

Không suy ra ảnh/địa chỉ tự động đồng bộ. Tránh ghi thông tin khách thật trong test. Việc Bỏ qua dữ liệu chưa lưu và Lưu lỗi cần chốt; đề xuất giữ dữ liệu khi thất bại nhưng chưa coi là quyết định mới.

### 3.5. Giao nhận

Địa chỉ lấy: dropdown và cảnh báo thiếu địa chỉ lấy mới. Địa chỉ giao: tên người nhận, điện thoại, địa chỉ chi tiết, Khu vực, Phường/Xã. Kiện hàng: 1 kiện, bút chì, trọng lượng 500 gram và kích thước 10 × 10 × 10 cm là ví dụ quan sát, không phải cấu hình mặc định. Ghi chú cho bưu tá riêng với ghi chú đơn hàng. Hợp đồng nguồn địa chỉ shop, phân cấp, quyền cập nhật, kiện nhiều, giới hạn số, đơn vị đo và tự điền khách Pending. Không khẳng định cần địa chỉ lấy của hãng đối tác vì không tích hợp; xác nhận đủ giao nhận cho luồng nội bộ khi làm Vận đơn.

### 3.6. COD, đối tác, tổng tiền, thanh toán

COD là toggle, ảnh bật và số tiền 0; nguyên tắc COD theo D124; nhập tay, phân bổ tiền đã trả và thời điểm thu COD chi tiết Pending. Cổng KiotViet/Tự giao hàng là nhãn tham chiếu; không gọi dịch vụ tra cước, chọn hãng, tạo vận đơn đối tác, đồng bộ hoặc hiển thị quảng cáo tham chiếu trong chức năng thật. Nếu giữ shell, thao tác ẩn chỉ ảnh hưởng layout; hành vi Tự giao hàng nội bộ cần đặc tả riêng.

Tổng hợp: ghi chú đơn, Tổng tiền hàng (ảnh có số lượng/giá trị 0), Giảm giá, Khách cần trả. Popup VND/% đã thấy; căn cứ tính, trần, làm tròn theo D116–119; phân loại phí chi tiết Pending. Nút THANH TOÁN giữ phạm vi; chưa thấy form/validation; phương thức và trạng thái theo D122,127–128.

## 4. Quyết định INV2-D01–42

| ID | Nội dung | Trạng thái |
|---|---|---|
| INV2-D01 | Tách màn SCR-ORD-INV-002 — Tạo hóa đơn mới. | Xác nhận |
| INV2-D02 | Ba chế độ Bán nhanh / Bán thường / Bán giao hàng trong cùng đặc tả. | Xác nhận |
| INV2-D03 | Vòng 1 chỉ xác nhận Bán giao hàng; vòng 2 bổ sung Bán thường (D43–79); Bán nhanh đã chốt ở D80–101. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D04 | Thanh dưới chuyển chế độ trong cùng màn tạo, không phải tab danh sách. | Xác nhận |
| INV2-D05 | Bán giao hàng có vùng hàng hóa trái, thông tin giao hàng giữa và đối tác/thanh toán phải. | Xác nhận |
| INV2-D06 | Tìm hàng hóa (F3) trên thanh đầu. | Xác nhận |
| INV2-D07 | Kết quả tìm có ảnh, tên, mã, tồn, khách đặt và giá bán màu xanh (D49 làm rõ); KH đặt còn phụ thuộc Đặt hàng. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D08 | Có action + Thêm mới hàng hóa ở cuối kết quả; luồng chi tiết Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D09 | Có tab Hóa đơn 1 và nút x đóng tab; vòng đời tab theo D102–110; reload Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D10 | Ghi nhận menu lối tắt Thêm mới đặt hàng và Thêm mới sửa chữa; không triển khai sâu. Đặt hàng Pending, Sửa chữa ngoài phạm vi. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D11 | Cụm icon góc phải chưa đủ căn cứ, Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D12 | Dropdown đầu là Người bán. | Xác nhận |
| INV2-D13 | Danh sách người bán lấy từ danh mục nhân sự; ảnh chỉ minh họa các lựa chọn, không hardcode. | Xác nhận |
| INV2-D14 | Dropdown thứ hai là Kênh bán. | Xác nhận |
| INV2-D15 | Ghi nhận Bán trực tiếp, Khác và + Thêm kênh bán; hành vi tạo kênh Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D16 | Giữ Kênh bán trên màn tạo dù bỏ lọc/cột/trường sửa ở danh sách hóa đơn. | Xác nhận |
| INV2-D17 | Tìm khách theo từ khóa; tên/mã quan sát được, số điện thoại chưa kiểm chứng. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D18 | Dấu + mở popup Thêm khách hàng. | Xác nhận |
| INV2-D19 | Modal có Thông tin chung và Thông tin xuất hóa đơn. | Xác nhận |
| INV2-D20 | Thông tin chung: mã, nhóm, tên bắt buộc, ngày sinh, giới tính, điện thoại, email, Facebook, ghi chú, địa chỉ, khu vực, phường/xã, ảnh. | Xác nhận |
| INV2-D21 | Thông tin xuất hóa đơn: loại cá nhân/hộ kinh doanh hoặc doanh nghiệp, tên người mua, đơn vị, MST, CCCD/CMND, hộ chiếu, email, số điện thoại, địa chỉ, tỉnh/thành, phường/xã, ngân hàng, STK, nút Tra cứu MST. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D22 | Modal có Bỏ qua và Lưu; validation, lưu, quyền và tích hợp chờ module Khách hàng. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D23 | Khối giao hàng có người nhận, điện thoại, địa chỉ chi tiết, khu vực, phường/xã; hành vi tự điền khi chọn khách chưa kiểm chứng. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D24 | Cảnh báo đỏ Vui lòng thêm địa chỉ lấy hàng mới là trạng thái thiếu địa chỉ lấy hàng. | Xác nhận |
| INV2-D25 | Có địa chỉ lấy/giao; cần đủ trước thanh toán giao hàng; hợp đồng validation chi tiết Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D26 | Có thông tin kiện; ảnh thấy 1 kiện, chưa chốt mặc định toàn hệ thống. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D27 | Bút chì sửa thông tin kiện; nội dung popup Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D28 | Ảnh thấy 500 gram và 10 × 10 × 10 cm; chỉ dữ liệu ví dụ, không hardcode. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D29 | Có ghi chú cho bưu tá. | Xác nhận |
| INV2-D30 | Có toggle Thu hộ tiền (COD). | Xác nhận |
| INV2-D31 | Khi bật COD hiển thị số tiền thu hộ; cách cập nhật chưa kiểm chứng. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D32 | Vòng 1 hoãn; D124 xác nhận COD là khoản còn phải thu hộ, không phải thực thu; phân bổ cụ thể Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D33 | Khu vực Cổng KiotViet/Tự giao hàng ghi nhận theo ảnh; phần đối tác không có chức năng. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D34 | Không tra cước, chọn hãng, tạo vận đơn qua đối tác hoặc đồng bộ đối tác trong phạm vi vòng này; không loại module Vận đơn nội bộ. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D35 | Ẩn đối tác giao hàng là thao tác ẩn panel hiển thị, không nghiệp vụ đối tác. | Xác nhận |
| INV2-D36 | Nếu cần giữ shell UI không chức năng; cách bố trí cuối cùng Pending; không ẩn nút Thanh toán cùng panel. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D37 | Tổng kết có Ghi chú đơn hàng, Tổng tiền hàng, Giảm giá, Khách cần trả. | Xác nhận |
| INV2-D38 | Nhấn Giảm giá mở popup. | Xác nhận |
| INV2-D39 | Popup có VND và %. | Xác nhận |
| INV2-D40 | Vòng 1 hoãn; D116–119 chốt giảm giá hóa đơn, trần và làm tròn VND; chi tiết kỹ thuật Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |
| INV2-D41 | Nút chính THANH TOÁN. | Xác nhận |
| INV2-D42 | Vòng 1 hoãn; D120–131 chốt phương thức, trạng thái và nguyên tắc ghi nhận; validation/popup và tích hợp chi tiết Pending. | Xác nhận phạm vi/quan sát; phần nêu Pending chưa chốt |

## 5. Hợp đồng liên module và cổng an toàn

- Product/Inventory: giá và tồn theo SKU/đơn vị, không nhân bản tồn; draft không ghi tồn; bán không giao ghi khi hoàn thành nghiệp vụ; Đặt hàng không giữ hàng (BOOK-D43); mốc xuất kho giao hàng đã chốt Đã lấy hàng (DEL-D54). Không thay đổi tồn từ ô tìm, draft UI hoặc các thao tác chưa chốt.
- Pricing: dùng nguồn giá đã xác nhận; không tự đổi giá lịch sử. Quyền sửa giá theo D70; mã quyền và cách chọn bảng theo D111–113; vị trí UI Pending.
- Dashboard: doanh thu là phần tiền hàng thực thu đủ điều kiện, loại phí vận chuyển thu hộ; COD chưa thu không phải doanh thu. Không đồng nhất Khách cần trả với doanh thu.
- Customer: modal dùng chung, không nhóm theo CUS-D02–04; khách lẻ, địa chỉ và công nợ theo BR-CUS; tích hợp/quyền dữ liệu Pending. Không tự bật Tra cứu MST.
- Vận đơn/Quản lý giao hàng: tự giao nội bộ, địa chỉ, trạng thái, thời điểm vận đơn chờ đặc tả, không thay thế bằng tích hợp đối tác.
- Sổ quỹ/thanh toán: tiền mặt/chuyển khoản, trả một phần, COD, công nợ và nhất quán theo D120–131; cọc, hủy/hoàn trả, đối soát và kỹ thuật còn mở. Không cho post production trước khi đủ hợp đồng.

## 6. Luồng, AC/TC và trạng thái

## F1 — Mở màn / chế độ
Hóa đơn chính → + Tạo mới → giao diện POS → chọn Bán giao hàng → xem ba vùng và tab hóa đơn. Bán thường đã đặc tả ở mục 9, Bán nhanh đã chốt ở D80–101. Tab/chuyển mode theo D102–110; giới hạn tab và khôi phục nháp bền vững Pending; không ngầm xóa giao dịch.

## F2 — Tìm hàng
Focus F3 → nhập từ khóa → kết quả tên/mã/ảnh/tồn/KH đặt → chọn hàng. Bán thường có D62–75 về merge, dòng phụ, giá, sửa/xóa; dòng hàng dùng chung; checkout UI Pending. Nút thêm mới hàng ghi nhận, chưa bật luồng ghi dữ liệu khi thiếu hợp đồng.

## F3 — Người bán, kênh, khách
Chọn người bán / kênh → tìm khách F4 → mở modal + nếu cần → 2 tab thông tin → Bỏ qua/Lưu. Hành vi sau lưu, khôi phục khách, địa chỉ tự điền và tài khoản đủ quyền chờ Customer.

## F4 — Giao nhận
Nhập/chọn địa chỉ lấy → người nhận, điện thoại, địa chỉ giao → thông tin kiện và ghi chú → COD. Nếu địa chỉ lấy thiếu, có trạng thái cảnh báo như ảnh. Popup kiện, quy tắc vùng và xác thực giao hàng chờ hợp đồng.

## F5 — Tổng tiền / thanh toán
Ghi chú → Giảm giá VND hoặc % → Khách cần trả → nút THANH TOÁN. Nghiệp vụ checkout cơ sở theo D120–131; không post production khi hợp đồng sự kiện, tài chính hoặc quyền chưa nghiệm thu. Panel đối tác không gọi API; ẩn panel không loại nút thanh toán. Tích hợp vận đơn nội bộ là dependency riêng.


Trạng thái UI loading/empty/error cho tìm kiếm và modal là đề xuất kỹ thuật để rà soát sau; không coi như hành vi KiotViet quan sát được.

| ID | AC | TC dự kiến | Phạm vi |
|---|---|---|---|
| AC-INV2-01 / TC-INV2-01 | Ba chế độ, Bán giao hàng có bố cục đã chốt | Mở màn, kiểm 3 chế độ và vùng; Bán thường theo AC19+, Bán nhanh theo AC33+ | Scope |
| AC-INV2-02 / TC-INV2-02 | Tab hóa đơn và điều khiển x | Kiểm nhãn và điều khiển; đóng khi có dữ liệu theo D105 | Partial |
| AC-INV2-03 / TC-INV2-03 | Menu lối tắt không mở nghiệp vụ ngoài phạm vi | Kiểm Đặt hàng/Sửa chữa không được bật khi chưa chốt | Scope |
| AC-INV2-04 / TC-INV2-04 | F3 vào tìm hàng | Kiểm focus và kết quả tên/mã/ảnh/tồn/KH đặt | UI |
| AC-INV2-05 / TC-INV2-05 | Giá xanh theo bảng giá, thêm hàng Bán thường theo D49–50 | Kiểm giá và thêm vào giỏ, không post tồn; form thêm mới hàng hóa Pending | Partial |
| AC-INV2-06 / TC-INV2-06 | Người bán lấy danh mục | Kiểm hiển thị nhiều lựa chọn không hardcode danh sách ảnh | UI |
| AC-INV2-07 / TC-INV2-07 | Kênh bán giữ ở create | Kiểm create có trường nhưng list không có cột/lọc/edit kênh | UI |
| AC-INV2-08 / TC-INV2-08 | Tìm khách F4 và nút + | Kiểm ô tìm, tên/mã, mở modal | UI |
| AC-INV2-09 / TC-INV2-09 | Hai tab modal khách | Kiểm đủ trường và tên được đánh dấu bắt buộc | UI |
| AC-INV2-10 / TC-INV2-10 | Tra cứu MST không mặc định tích hợp | Kiểm không gọi ngoài nếu chưa có hợp đồng | Blocked |
| AC-INV2-11 / TC-INV2-11 | Thông tin giao nhận | Kiểm các trường, cảnh báo thiếu địa chỉ lấy | Partial |
| AC-INV2-12 / TC-INV2-12 | Kiện hàng và ghi chú | Kiểm biểu tượng và trường; không hardcode giá trị mẫu | Partial |
| AC-INV2-13 / TC-INV2-13 | COD có bật/tắt và số tiền | Kiểm hiển thị; không mặc định công thức hoặc post doanh thu | Partial |
| AC-INV2-14 / TC-INV2-14 | Đối tác không chức năng | Kiểm không tra cước/chọn hãng/gọi API; ẩn panel không mất nút thanh toán | Scope |
| AC-INV2-15 / TC-INV2-15 | Popup giảm giá có VND/% | Kiểm hai lựa chọn; quy tắc D116–119, chưa chạy test | Partial |
| AC-INV2-16 / TC-INV2-16 | Thanh toán là action chính | Kiểm hiển thị; posting phải bị chặn cho tới khi đủ hợp đồng | Blocked |
| AC-INV2-17 / TC-INV2-17 | Kế thừa giá và doanh thu | Kiểm thiết kế không thay snapshot/không coi COD chưa thu là doanh thu | Design |
| AC-INV2-18 / TC-INV2-18 | Dữ liệu cá nhân và quyền | Kiểm mẫu không có PII, quyền dữ liệu chi tiết Pending RBAC | Design |

## 7. Pending và nhắc lại

| ID | Hạng mục | Hướng xử lý |
|---|---|---|
| DEP-INV2-001 | Bán nhanh | Đóng phần phân tích Bán nhanh; xem D80–101 |
| DEP-INV2-002 | Icon, thêm mới hàng, KH đặt; reload và tie-break dòng tương đương | Chờ hành vi/Đặt hàng |
| DEP-INV2-003 | Customer, kênh, người bán, thời gian, RBAC | Chờ hợp đồng nguồn |
| DEP-INV2-004 | Địa chỉ, kiện, tự giao và vận đơn nội bộ | Chờ Vận đơn/Quản lý giao hàng |
| DEP-INV2-005 | Giá, giảm giá, phí, COD, thanh toán, công nợ, posting | Cơ sở D111–131 đã chốt; Sổ quỹ, COD, phí, posting chi tiết còn mở |
| REM-ORD-001 | Đặt hàng | Cả 3 màn Đặt hàng đã phân tích; đóng nhắc chờ ảnh |
| REM-ORD-002 / 003 | Lịch sử thanh toán / chiết khấu | Đã loại hai tab khỏi UI; không nhắc lại; dữ liệu tài chính/audit vẫn giữ |
| REM-ORD-004 | + Tạo mới | Cả ba chế độ đã phân tích; checkout chi tiết và posting còn mở |
| REM-ORD-005 / 006 | Menu ... và khối giao hàng mở rộng trên danh sách | Chưa đủ ảnh |

## 8. Nhật ký

02/12/2026: 13 ảnh và 42 quyết định xác nhận; tạo Draft v0.1 phạm vi Bán giao hàng. Giữ nguyên toàn bộ spec màn trước. Chưa chạy ứng dụng, chưa nghiệm thu production; không chỉnh sửa mã nguồn hoặc ổ D.


## 9. Bán thường — đặc tả bổ sung v0.2

### 9.1. Nguồn ảnh 14–23

| Ảnh | Tệp nguồn | Quan sát |
|---|---|---|
| 14 | image(20261202-121747).png | Toàn cảnh Bán thường, hai vùng; thanh dưới chọn Bán thường. |
| 15 | image(20261202-121820).png | Danh mục thường có 3 cột × 8 hàng, F4, ba icon và phân trang. |
| 16 | image(20261202-121852).png | Tooltip Lọc theo nhóm hàng. |
| 17 | image(20261202-121908).png | Drawer cây nhóm, tìm tên, Xóa chọn tất cả/Bỏ qua/Xong. |
| 18 | image(20261202-121928).png | Drawer thuộc tính trống ở dữ liệu mẫu. |
| 19 | image(20261202-121945).png | Chế độ hình ảnh: 4 cột × 3 hàng, giá trên ảnh, tên bên dưới. |
| 20 | image(20261202-121959).png | Ghi chú đơn hàng, Tổng tiền hàng. |
| 21 | image(20261202-122029).png | Ba khối hàng đã thêm; STT giảm dần, số lượng màu đỏ, giá và thành tiền. |
| 22 | image(20261202-122032).png | Khối có hai dòng số lượng/giá, dấu +/−, xóa dòng phụ. |
| 23 | image(20261202-122043).png | Menu dấu ba chấm: Ghi chú, Xem chi tiết. |

Các thành phần không chụp lại được người dùng cho biết giống Bán giao hàng. Chỉ kế thừa quy tắc đã xác nhận; không tự thêm trường giao nhận hoặc thanh toán vào Bán thường. Ảnh tham chiếu có giá xanh khác 0; D49 xác nhận đó là giá bán của hệ thống đề xuất. Không khẳng định cách KiotViet truy vấn bảng giá hoặc cách cấu hình danh mục thực tế.

### 9.2. Layout và danh mục (FT-INV-019)

Hai vùng chính: trái là giỏ hàng của tab hiện tại (khung hàng, ghi chú và tổng tiền ở dưới); phải là F4/Thêm khách, ba nút lọc nhóm/thuộc tính/chế độ ảnh, danh mục và thanh phân trang/Thanh toán. Thanh F3 và tab dùng chung. Chế độ thường 3 cột × 8 hàng ở desktop mẫu, chế độ hình ảnh 4 × 3; kích thước khác chờ UI design. Card hiện ảnh/placeholder, tên và giá bán theo bảng giá; không dùng số giá làm số tồn. Click card thêm vào tab hiện hành. Lưu lựa chọn chế độ theo tài khoản, mặc định thường. Danh mục lấy nguồn SKU/đơn vị bán; phạm vi toàn bộ hay danh mục được cấu hình, sắp xếp catalog, bảng giá mặc định/chọn bảng, xử lý giá thiếu vẫn chờ xác nhận. Không hardcode số trang hoặc dữ liệu ảnh.

### 9.3. Lọc nhóm và thuộc tính (FT-INV-020)

Drawer phải có overlay, tiêu đề, nút đóng, Xóa chọn tất cả, Bỏ qua, Xong. Nhóm: cây danh mục chung, tìm không dấu; cha bao gồm con; OR giữa nhóm. Thuộc tính: lấy thuộc tính SKU thật, OR giữa giá trị cùng thuộc tính, AND giữa thuộc tính và nhóm. Không có thuộc tính hiển thị empty có giải thích. Lựa chọn nháp độc lập điều kiện đã áp dụng; Xóa chọn tất cả sửa nháp, Bỏ qua/đóng không commit, Xong commit; reset trang hợp lệ. Các filter chỉ tác động danh mục phải, không xóa dòng, ghi chú, số lượng hay giá của giỏ. Loading/error và bỏ kết quả request cũ là đề xuất kỹ thuật.

### 9.4. Dòng hàng (FT-INV-021/022)

| Điều khiển | Hành vi đã xác nhận | Ràng buộc/điểm mở |
|---|---|---|
| Thêm hàng | Khối mới trên cùng, mặc định 1 đơn vị; thêm lại cùng SKU/ĐVT tăng dòng phù hợp | D114 chọn theo giá/ghi chú; tie-break nếu nhiều ứng viên tương đương Pending; không tự gộp các giá/ghi chú khác nhau |
| +/- và nhập lượng | Cập nhật số lượng dòng | Độ chính xác theo đơn vị; xử lý lượng 0/âm/rỗng chưa chốt riêng |
| + trên khối | Tạo dòng phụ cùng SKU để bán giá/ghi chú khác | Giá mặc định và cách ưu tiên dòng mới Pending |
| Giá | Giá bán thực tế có thể chỉnh nếu có quyền; giữ giá gốc và giá thực tế | Mã RBAC, biên giá, mức giảm dòng, làm tròn, thời điểm audit bền vững Pending |
| Thành tiền | Lượng × giá thực tế, tự cập nhật | Giảm giá dòng/phiếu và quy tắc làm tròn cuối Pending |
| Xóa | Xóa phụ chỉ ảnh hưởng dòng đó; xóa cả khối nhiều dòng phải xác nhận | Không tạo nghiệp vụ hoàn tồn từ giỏ chưa ghi sổ |
| ⋮ | Ghi chú dòng; Xem chi tiết hàng dùng chung | Popup/chi tiết tham chiếu chưa có ảnh; phân quyền dữ liệu |
| Tổng tiền | Cộng thành tiền mọi dòng trong hóa đơn; ghi chú đơn riêng theo tab | Giảm giá theo D116–119; vị trí bước thanh toán Bán thường Pending |

Mô hình phân tích đề xuất: `invoiceDraftId`, `skuId`, `sellUnitId`, `lineId`, `quantity`, `unitPriceOriginal`, `unitPriceActual`, `note`, `conversionFactor`; không dùng mã hiển thị làm khóa bất biến. Khối theo SKU và đơn vị; dòng phụ có ID độc lập. Đây là mô hình phân tích, không phải API đã khóa. Ví dụ giả lập: 1 SKU có hai dòng 1 × 250.000 và 1 × 200.000 thì tổng 450.000, lượng 2; bỏ một dòng chỉ trừ giá trị và lượng của dòng ấy. Tổng không bị ảnh hưởng bởi lọc danh mục.

Kiểm tra tồn theo SKU vật lý: tổng lượng cơ bản = Σ(lượng dòng × hệ số quy đổi). Ví dụ cùng SKU: hai dòng 2 và 3 đơn vị cơ bản, thêm 1 hộp hệ số 6, tổng 11; tồn 10 → cảnh báo đỏ. Không nhân tồn cho từng ĐVT hoặc dòng phụ. Chính sách oversell kế thừa Hàng hóa (cảnh báo, không mặc định chặn); thời điểm giữ hàng/xuất kho khi thanh toán, cạnh tranh giữa tab/nhân viên và điều kiện giao hàng vẫn Pending. Thao tác giỏ không ghi tồn hoặc tài chính.

### 9.5. Luồng và an toàn

F6: Bán thường → chọn chế độ danh mục → lọc nháp → Xong → chọn card → thêm/sửa/xóa giỏ → tổng tiền cập nhật. F7: mở dấu + khối → tạo dòng phụ → chỉnh lượng/giá có quyền/ghi chú → xóa phụ hoặc khối; giữ giỏ khi xem chi tiết. F8: Thanh toán là action chính nhưng nghiệp vụ cơ sở theo D111–131; checkout UI, COD/phí và posting chi tiết chưa chốt; không bật ghi nhận production. Chuyển mode và tab theo D102–110; reload Pending; không ngầm làm mất giao dịch.

### 9.6. Quyết định INV2-D43–79

| ID | Nội dung | Quyết định |
|---|---|---|
| INV2-D43 | Bố cục Bán thường | Hai vùng: giỏ trái và danh mục/khách/thanh toán phải. |
| INV2-D44 | Dùng chung | Kế thừa F3, F4, thêm khách, tab hóa đơn; vòng đời tab vẫn Pending. |
| INV2-D45 | Danh mục | Hai chế độ thông thường và hình ảnh. |
| INV2-D46 | Mặc định | Chế độ thông thường nếu chưa có tùy chọn tài khoản. |
| INV2-D47 | Phân trang danh mục | 24 hàng/trang thông thường, 12 hình ảnh ở desktop tham chiếu; responsive khác Pending. |
| INV2-D48 | Ảnh thiếu | Dùng placeholder. |
| INV2-D49 | Giá màu xanh | Giá bán theo bảng giá đang áp dụng; làm rõ D07, không phải số lượng. |
| INV2-D50 | Chọn hàng | Click hàng trong danh mục thêm vào hóa đơn đang lập. |
| INV2-D51 | Tùy chọn | Lưu chế độ danh mục riêng theo tài khoản. |
| INV2-D52 | Lọc nhóm | Drawer phải. |
| INV2-D53 | Cây nhóm | Tái sử dụng cây nhóm Hàng hóa. |
| INV2-D54 | Nhóm cha | Bao gồm các nhóm con. |
| INV2-D55 | Tìm nhóm | Tìm tên, tiếng Việt không dấu. |
| INV2-D56 | Xóa chọn | Xóa các lựa chọn nháp trong drawer. |
| INV2-D57 | Bỏ qua/Xong | Bỏ qua không áp dụng; Xong áp dụng. |
| INV2-D58 | Lọc thuộc tính | Nguồn thuộc tính thực từ Hàng hóa. |
| INV2-D59 | Phép lọc | OR giữa giá trị cùng thuộc tính; AND giữa thuộc tính và nhóm hàng; OR giữa nhóm được chọn theo common. |
| INV2-D60 | Không thuộc tính | Hiện trạng thái trống rõ ràng. |
| INV2-D61 | Phạm vi lọc | Chỉ danh mục bên phải, không xóa giỏ. |
| INV2-D62 | Thứ tự | Hàng mới thêm hiển thị trên cùng. |
| INV2-D63 | Số lượng mặc định | 1 đơn vị. |
| INV2-D64 | Sửa lượng | Nhập trực tiếp hoặc +/-. |
| INV2-D65 | Thêm trùng | Cùng SKU và đơn vị tăng số lượng dòng bán phù hợp hiện có; D114 chọn theo giá/ghi chú; tie-break nếu nhiều ứng viên tương đương Pending. |
| INV2-D66 | Dấu + khối hàng | Thêm dòng phụ cùng SKU để có giá hoặc ghi chú khác. |
| INV2-D67 | Dòng phụ | Số lượng, giá và ghi chú độc lập. |
| INV2-D68 | Xóa dòng phụ | Chỉ dòng phụ tương ứng. |
| INV2-D69 | Xóa khối | Xóa cả khối; xác nhận nếu có nhiều dòng. |
| INV2-D70 | Sửa giá | Chỉ quyền phù hợp; lưu giá gốc và giá thực tế, audit. |
| INV2-D71 | Thành tiền | Tự cập nhật theo lượng và giá thực tế. |
| INV2-D72 | Vượt tồn | Cảnh báo đỏ, kế thừa chính sách bán vượt tồn của Hàng hóa; chưa chốt thời điểm posting. |
| INV2-D73 | Tổng hợp tồn | Cộng số lượng mọi dòng và đơn vị quy đổi của cùng SKU vật lý. |
| INV2-D74 | Ghi chú dòng | Thêm/sửa ghi chú dòng tương ứng. |
| INV2-D75 | Xem chi tiết | Mở chi tiết hàng dùng chung, không mất hóa đơn đang lập. |
| INV2-D76 | Ghi chú đơn | Riêng từng hóa đơn. |
| INV2-D77 | Tổng tiền hàng | Cộng thành tiền tất cả dòng. |
| INV2-D78 | Giảm giá | Không thấy vùng giảm giá hóa đơn ở màn Bán thường; chờ bước thanh toán. |
| INV2-D79 | Thanh toán | Luồng chi tiết Pending. |

Toàn bộ D43–79 được xác nhận, kể cả quyết định hoãn. Hành vi thực tế KiotViet của dấu +, xem chi tiết, sửa giá, cảnh báo đỏ, danh mục và checkout còn thiếu bằng chứng; các hành vi đề xuất đã xác nhận là nghiệp vụ riêng của shop.

### 9.7. Acceptance criteria / test cases bổ sung

Chỉ thiết kế kiểm thử; chưa chạy ứng dụng.

| ID | AC | TC dự kiến | Phạm vi |
|---|---|---|---|
| AC-INV2-19 / TC-INV2-19 | Bố cục Bán thường | D43–44: Mở Bán thường; giỏ trái, danh mục/khách/thanh toán phải, F3/F4 và tab chung; không có panel giao nhận. | UI |
| AC-INV2-20 / TC-INV2-20 | Danh mục và cỡ trang | D45–48,51: Đổi hai chế độ, kiểm 24/12 ở desktop tham chiếu, thiếu ảnh có placeholder; reload hai tài khoản không lẫn tùy chọn. | UI |
| AC-INV2-21 / TC-INV2-21 | Giá theo bảng áp dụng và thêm hàng | D49–50: Giá hợp lệ 68.000 hoặc 0 hiển thị là giá, click tạo dòng trong tab hiện hành, không posting; xử lý thiếu nguồn giá chờ checkout. | Partial |
| AC-INV2-22 / TC-INV2-22 | Drawer nhóm | D52–55: Mở drawer, tìm không dấu, chọn cha gồm nhóm con; chọn nhiều nhóm theo common. | UI |
| AC-INV2-23 / TC-INV2-23 | Commit lọc | D56–57: Chọn nhóm, Bỏ qua không đổi; Xóa chọn tất cả rồi Xong bỏ lọc; reset trang hợp lệ. | UI |
| AC-INV2-24 / TC-INV2-24 | Thuộc tính | D58–60: Hai giá trị cùng thuộc tính OR, khác thuộc tính AND, kết hợp nhóm; không dữ liệu có empty rõ. | UI |
| AC-INV2-25 / TC-INV2-25 | Không mất giỏ | D61: Thêm hàng rồi đổi bộ lọc/đổi chế độ danh mục, các dòng hóa đơn vẫn còn. | UI |
| AC-INV2-26 / TC-INV2-26 | Thêm và sửa lượng | D62–65: Hàng mới lên đầu, mặc định 1; nhập và +/-; thêm cùng SKU/đơn vị tăng dòng phù hợp; D114 chọn phù hợp giá/ghi chú; tie-break nếu nhiều ứng viên tương đương Pending. | Partial |
| AC-INV2-27 / TC-INV2-27 | Dòng phụ độc lập | D66–69: Tạo dòng phụ giá/ghi chú khác, sửa lượng; xóa phụ không xóa dòng còn lại; xóa cả khối nhiều dòng xác nhận. | UI |
| AC-INV2-28 / TC-INV2-28 | Giá và thành tiền | D70–71: Thử quyền cho phép/từ chối sửa, giữ giá gốc/giá thực tế, tính lượng × giá; độ chính xác/giảm giá dòng chờ hợp đồng. | Partial |
| AC-INV2-29 / TC-INV2-29 | Kiểm tra tồn tổng hợp | D72–73: Cùng SKU 2 dòng và 1 đơn vị quy đổi; so tổng về đơn vị cơ bản với tồn; vượt tồn cảnh báo đỏ, không nhân tồn. | Design |
| AC-INV2-30 / TC-INV2-30 | Menu dòng | D74–75: Ghi chú chỉ ảnh hưởng dòng đích; mở chi tiết sản phẩm có quyền rồi quay lại không mất giỏ. | Partial |
| AC-INV2-31 / TC-INV2-31 | Tổng tiền và ghi chú | D76–77: Tách ghi chú theo hóa đơn; tổng tất cả dòng kể cả dòng phụ, không bị ảnh hưởng bởi lọc danh mục. | UI |
| AC-INV2-32 / TC-INV2-32 | Chặn nghiệp vụ chưa chốt | D78–79: Draft không post; giảm giá theo D116–119; checkout UI và posting production chờ hợp đồng. | Blocked |

### 9.8. Phụ thuộc và phạm vi thay đổi

- DEP-INV2-006: phạm vi danh mục/nguồn bảng giá, chính sách dòng trùng và mặc định dòng phụ; Pending chi tiết.
- DEP-INV2-007: quyền sửa giá/audit, độ chính xác lượng/tiền, giảm giá dòng, popup xem chi tiết; Pending triển khai.
- DEP-INV2-001: Bán nhanh đã có 8 ảnh. Checkout UI, COD/fee allocation, thời điểm xuất kho giao hàng và khôi phục draft vẫn mở.
- REM-ORD-002/003: đóng do loại khỏi UI danh sách theo yêu cầu mới; không xóa nghiệp vụ hoặc dữ liệu tài chính. Đặt hàng đã có baseline giới hạn; các nghiệp vụ hoãn vẫn Pending.
- 02/12/2026 v0.2: thêm 10 ảnh, 37 quyết định, 4 nhóm chức năng, 14 cặp AC/TC; không tuyên bố sẵn sàng production.

## 10. Bán nhanh và nghiệp vụ dùng chung — v1.0

### 10.1. Bản đồ ảnh 24–31 (OBSERVED)
| Ảnh | Tệp nguồn | Quan sát |
|---|---|---|
| 24 | image(20261202-181955).png | Toàn cảnh Bán nhanh: giỏ trái, thanh toán phải, thanh mode chọn nhanh. |
| 25 | image(20261202-182009).png | Panel người bán/kênh/ngày, F4, tổng/giảm/cần trả, chưa có tài khoản ngân hàng, nút thanh toán. |
| 26 | image(20261202-182025).png | Dropdown F3 có ảnh, tên, mã, Tồn, KH đặt và giá xanh, + Thêm mới hàng hóa. |
| 27 | image(20261202-182057).png | Một dòng có SKU, lượng, +/−, giá, thành tiền, + và menu. |
| 28 | image(20261202-182108).png | Khối cùng SKU có hai dòng, lượng/giá độc lập, xóa phụ. |
| 29 | image(20261202-182119).png | Menu Ghi chú và Xem chi tiết. |
| 30 | image(20261202-182137).png | Icon ⓘ bên dưới tên hàng. |
| 31 | image(20261202-182147).png | Popup Tồn, Tổng KH đặt, Có thể bán; Tổng cộng và Chi nhánh trung tâm, số mẫu 0. |

### 10.2. Layout và thông tin tồn (FT-INV-023/024)

Bán nhanh: vùng trái rộng cho các dòng giỏ, ghi chú đơn cuối vùng; bên phải người bán, kênh, ngày giờ, F4 và nút +, tổng tiền hàng, giảm giá VND/%, khách cần trả, thông báo ngân hàng, THANH TOÁN. Không có danh mục/lọc như Bán thường hay trường giao nhận như Bán giao hàng. F3 theo mã/tên/barcode; hành vi quét icon chưa xác minh. Dòng, tách dòng, ghi chú, quyền giá, tổng hợp tồn dùng chung cả ba mode. Icon ⓘ mở popup chỉ đọc, khác menu Xem chi tiết sản phẩm. Một kho; dòng Tổng cộng và Kho trung tâm cùng số liệu, không cộng hai lần. Tồn lấy Inventory và quy đổi theo đơn vị bán; giữ dấu tồn âm. Tổng KH đặt không hiển thị giả 0 nếu nguồn chưa có; Có thể bán không trừ KH đặt: max(0, tồn thực tế quy đổi) nếu tồn biết được, theo BOOK-D43–45. KH đặt là nhu cầu riêng, chưa có nguồn thì hiện chưa có dữ liệu; không làm mất chỉ số khả dụng nếu tồn đã biết. Số liệu mẫu 0 không phải mặc định. Kiểm lượng cơ bản tổng theo SKU trên mọi dòng/đơn vị. Cảnh báo vượt tồn theo baseline; chính sách định giá xuất khi tồn âm vẫn mở.

### 10.3. Ngân hàng (FT-INV-025)

Không có tài khoản: trạng thái trống và + Thêm tài khoản. Chỉ người được cấp quyền có thể thêm/sửa qua chức năng quản lý chung; form, dữ liệu định danh, nguồn xác nhận chuyển khoản và QR Pending. Không bắt buộc tài khoản cho tiền mặt; không coi việc tạo QR, tải ảnh biên nhận hay click nút là tiền đã vào tài khoản. Không bật tích hợp ngân hàng chưa chốt.

### 10.4. Tab, mode, trạng thái (FT-INV-010/026)

Mỗi draft có định danh riêng, giỏ, khách, bảng giá, giảm giá, ghi chú riêng. + tròn tạo draft mới; đổi tab không mất dữ liệu. Đóng tab có dữ liệu yêu cầu xác nhận; đóng cuối tạo tab trống. Chuyển mode giữ hàng, giá, khách; cảnh báo thông tin không tương thích trước khi chuyển, chính sách giữ/loại dữ liệu giao nhận cụ thể Pending. Không tự xóa dữ liệu. Reload/khôi phục bền vững, giới hạn tab Pending. Draft chưa phát sinh tồn, tiền hay công nợ; mã chính thức chỉ cấp khi ghi nhận thành công; mô hình mã và transaction kỹ thuật Pending. Không giao hàng: Hoàn thành khi giao dịch bán được xác nhận/ghi nhận. Giao hàng: Đang xử lý lúc ghi nhận; mốc xuất kho, giao thất bại, chuyển hoàn, sửa/hủy Pending. Không đồng nhất trạng thái hóa đơn, trạng thái giao và trạng thái thanh toán.

### 10.5. Giá và tổng tiền (FT-INV-017/027)

Bảng giá chung mặc định; bảng giá phụ chỉ dùng nếu đủ điều kiện theo SCR-PRICE-001; thay bảng khi có hàng phải preview và xác nhận, không tự tính lại hóa đơn đã ghi nhận. Chính sách không có SKU trong bảng phụ kế thừa Thiết lập giá. Thêm lại cùng SKU/đơn vị: chỉ gộp dòng phù hợp giá và ghi chú mặc định; không có thì tạo mới. Nếu nhiều dòng đều phù hợp, tie-break kỹ thuật còn mở, không gộp dòng khác giá/ghi chú. Tách dòng có ID riêng. Giá 0 khác giá thiếu; chấp nhận giá 0 hợp lệ hoặc xác nhận quyền, không âm thầm biến null thành 0. Chỉnh giá kiểm quyền và audit. Lưu giá gốc, giá thực tế, giảm giá và bảng giá snapshot; giữ hệ số quy đổi theo hợp đồng Product/Inventory, chi tiết schema Pending.

T = tổng thành tiền dòng; mỗi dòng = lượng × giá thực tế, thành tiền làm tròn đến VND. D = giảm giá hóa đơn VND hoặc % trên tổng hàng đủ điều kiện, 0 ≤ D ≤ T_đủ_điều_kiện. Phân bổ D theo tỷ trọng thành tiền đủ điều kiện, tổng phân bổ phải đúng D, không vượt giá dòng; phần dư xử lý ổn định (thứ tự/rounding tie-break kỹ thuật Pending). Nếu tổng đủ điều kiện 0 thì D=0; không chia 0. Tiền hàng ròng G=T−D. Nếu có phí giao hàng hợp lệ H, khách cần trả P=G+H trong ví dụ đã đề xuất; phân loại từng loại phí, thuế, giảm giá dòng bổ sung, tiền thừa và công nợ cũ chưa chốt. Không dùng float; lưu tiền VND nguyên cho thành tiền, giá đơn vị decimal nếu cần, giới hạn/precision và rounding tie-break kỹ thuật Pending. Ví dụ: T=1.000.000; D=100.000; H=30.000; P=930.000. Khách thực trả 500.000 thì còn phải thu 430.000; không kết luận 500.000 là doanh thu hàng hóa khi chưa có phân bổ phí. Không giao hàng không tự phát sinh H. Bán thường giảm giá ở checkout chưa có ảnh.

### 10.6. Thanh toán, COD và posting (FT-INV-018/028)

Khách lẻ ở Nhanh/Thường chỉ khi trả đủ; công nợ phải gắn hồ sơ khách cụ thể. Phiên bản đầu tiền mặt/chuyển khoản; Thẻ/Ví chỉ là quan sát dropdown danh sách, không bật phương thức mới. Trả một phần ghi phần còn lại cho khách cụ thể; tiền trả thật mới là thanh toán, COD là phần còn phải thu hộ, không phải khoản thực thu. Nếu chọn COD, số còn phải thu có thể thuộc COD; không đồng thời tạo hai nghĩa vụ phải thu cho cùng khoản. Phân bổ tiền hàng/ship, quy tắc COD, công nợ và đối soát chi tiết Pending; không tự đăng sổ khi không đủ hợp đồng. Dashboard BR-REV nhận tiền hàng thực thu đủ điều kiện, không gồm phí vận chuyển thu hộ, cọc chỉ khi phân bổ và thu nợ chỉ khoản mới; không ghi lặp. Không coi tổng hóa đơn là doanh thu.

Khi ghi nhận thành công, từng sự kiện có quyền tác động phải cập nhật hóa đơn, tồn và giao dịch tài chính liên quan một cách nhất quán, chống gửi trùng. Bán không giao: sự kiện xác nhận bán/ghi nhận là mốc hoàn thành; thiết kế posting và liên kết Sổ quỹ chưa nghiệm thu. Bán giao: ghi trạng thái Đang xử lý; không trừ tồn tại tạo; xuất một lần khi Đã lấy hàng (DEL-D54); mỗi sự kiện sau phải có khóa chống trùng và không post lại tồn/tiền. Không ghi nợ COD hai lần; không tự tạo phiếu thu chỉ vì phát sinh nghĩa vụ. Thất bại giữ draft và dữ liệu, retry phải nhận biết kết quả giao dịch trước đó (chi tiết kỹ thuật Pending). Validation UI, popup checkout, ngân hàng, nhiều phương thức, tiền đưa/thừa, hủy/đổi sửa đã ghi nhận và nhận hàng hoàn Pending. Không phát hành production trước khi hoàn tất hợp đồng, RBAC và kiểm thử.

### 10.7. Quyết định INV2-D80–131 (CONFIRMED, gồm quyết định hoãn)
| ID | Nội dung | Quyết định xác nhận |
|---|---|---|
| INV2-D80 | Bố cục | Hai vùng: hàng đang bán và panel thanh toán. |
| INV2-D81 | Danh mục | Không có danh mục bên phải như Bán thường. |
| INV2-D82 | Tìm hàng | F3, mã/tên/barcode dùng chung. |
| INV2-D83 | Tìm khách | F4 và modal thêm khách dùng chung. |
| INV2-D84 | Người bán/kênh | Dùng chung Bán giao hàng, giữ ngoại lệ Kênh bán create. |
| INV2-D85 | Dòng hàng | Kế thừa quy tắc Bán thường. |
| INV2-D86 | Tách dòng | Cùng SKU/đơn vị có nhiều giá hoặc ghi chú riêng. |
| INV2-D87 | Ghi chú | Cuối khu vực hàng hóa, riêng theo tab. |
| INV2-D88 | Giảm giá | Panel phải, VND hoặc %. |
| INV2-D89 | Icon thông tin | Mở popup tồn kho. |
| INV2-D90 | Phạm vi popup | Dùng chung ba chế độ. |
| INV2-D91 | Quyền popup | Chỉ đọc, không sửa tồn. |
| INV2-D92 | Kho | Một kho trung tâm, không quản lý chi nhánh. |
| INV2-D93 | KH đặt | Nhu cầu đặt chưa xử lý riêng, không giữ hàng (BOOK-D43–44); công thức nguồn Pending, không giả định 0. |
| INV2-D94 | Có thể bán | Cập nhật theo BOOK-D43–45: max(0, tồn thực tế theo đơn vị bán), không trừ KH đặt; nếu tồn chưa biết thì chưa có dữ liệu. |
| INV2-D95 | Đơn vị | Hiển thị theo đơn vị bán, hệ số quy đổi. |
| INV2-D96 | Cảnh báo | Kế thừa cảnh báo bán vượt tồn; không tự đặt chính sách giá vốn tồn âm. |
| INV2-D97 | Ngân hàng trống | Hiện thông báo chưa có tài khoản. |
| INV2-D98 | Thêm tài khoản | Mở hoặc điều hướng quản lý ngân hàng dùng chung, hợp đồng form Pending. |
| INV2-D99 | Quyền ngân hàng | Chỉ người đủ quyền thêm/sửa. |
| INV2-D100 | Tiền mặt | Không bắt buộc có tài khoản ngân hàng. |
| INV2-D101 | QR | Mục đích, dữ liệu, xác nhận giao dịch Pending. |
| INV2-D102 | Thêm tab | Nút + tạo hóa đơn đang lập mới. |
| INV2-D103 | Tách dữ liệu | Mỗi tab độc lập hàng, khách, bảng giá, giảm giá, ghi chú. |
| INV2-D104 | Chuyển tab | Giữ nguyên dữ liệu tab khác. |
| INV2-D105 | Đóng tab | Tab có dữ liệu phải xác nhận bỏ. |
| INV2-D106 | Tab cuối | Đóng xong mở tab trống mới. |
| INV2-D107 | Đổi mode | Giữ hàng, giá, khách; cảnh báo dữ liệu không tương thích. |
| INV2-D108 | Draft | Không trừ tồn, không doanh thu/công nợ. |
| INV2-D109 | Mã hóa đơn | Tự sinh khi ghi nhận thành công. |
| INV2-D110 | Reload | Chính sách lưu/khôi phục nháp Pending. |
| INV2-D111 | Bảng giá mặc định | Bảng giá chung. |
| INV2-D112 | Bảng giá phụ | Tuân thủ hiệu lực và phạm vi Thiết lập giá. |
| INV2-D113 | Đổi bảng giá | Preview thay đổi giá, xác nhận nếu đã có hàng. |
| INV2-D114 | Thêm lại SKU | Cộng dòng cùng SKU/đơn vị phù hợp giá và ghi chú mặc định; nếu không có tạo mới. |
| INV2-D115 | Giá 0 | Giá hợp lệ hoặc người có quyền xác nhận; không thay dữ liệu thiếu bằng 0. |
| INV2-D116 | Giảm giá hóa đơn | Không âm, không vượt tổng hàng đủ điều kiện. |
| INV2-D117 | Phân bổ | Theo tỷ trọng thành tiền; xử lý phần dư làm tròn. |
| INV2-D118 | Snapshot | Lưu giá gốc, giá thực tế, giảm giá tại ghi nhận. |
| INV2-D119 | Tiền | Thành tiền làm tròn đến đồng; không dùng float để tính tiền. |
| INV2-D120 | Khách lẻ | Nhanh/thường cho phép không tạo hồ sơ nếu trả đủ. |
| INV2-D121 | Công nợ | Bắt buộc khách hàng cụ thể. |
| INV2-D122 | Phương thức | Tiền mặt, chuyển khoản ở phiên bản đầu. |
| INV2-D123 | Thanh toán một phần | Cho phép với khách cụ thể, ghi phần công nợ. |
| INV2-D124 | COD | Khoản phải thu hộ còn lại, chưa là tiền đã thu. |
| INV2-D125 | Doanh thu | Theo khoản tiền hàng thực nhận đủ điều kiện, BR-REV Dashboard. |
| INV2-D126 | Ghi nhận | Hóa đơn, tồn kho và tài chính nhất quán, chống gửi trùng; giao hàng theo sự kiện đã chốt. |
| INV2-D127 | Không giao hàng | Hoàn thành khi nghiệp vụ bán đã xác nhận và ghi nhận thành công. |
| INV2-D128 | Giao hàng | Trạng thái Đang xử lý; thời điểm xuất kho/vòng đời chờ Quản lý giao hàng. |
| INV2-D129 | Phí vận chuyển | Phân biệt phí thu hộ và doanh thu bán hàng. |
| INV2-D130 | Thất bại | Giữ dữ liệu để thử lại. |
| INV2-D131 | Popup thanh toán | Giao diện và các thao tác chưa có ảnh Pending. |

### 10.8. Acceptance criteria / test cases bổ sung

| ID | D | AC | TC dự kiến |
|---|---|---|---|
| AC-INV2-33 / TC-INV2-33 | 80–88 | Bán nhanh | Mở mode; không có danh mục, có F3/F4, panel tổng/giảm/thu và ghi chú; tách dòng dùng chung. |
| AC-INV2-34 / TC-INV2-34 | 89–92 | Popup tồn | Click ⓘ; popup chỉ đọc, một kho, tổng không đếm trùng; đóng giữ giỏ. |
| AC-INV2-35 / TC-INV2-35 | 93–96 | Tồn khả dụng | Tồn 92, KH đặt 12 → có thể bán 92; thiếu nguồn KH đặt chỉ đánh dấu nhu cầu chưa có dữ liệu, không trừ tồn. Nếu tồn chưa biết thì khả dụng chưa có dữ liệu; quy đổi và cảnh báo đúng. |
| AC-INV2-36 / TC-INV2-36 | 97–101 | Ngân hàng | Không tài khoản vẫn bán tiền mặt; người thiếu quyền không thêm/sửa; QR và xác nhận ngân hàng blocked. |
| AC-INV2-37 / TC-INV2-37 | 102–106 | Tab | Thêm hai tab, đổi không mất giỏ/khách/giá/ghi chú; đóng có dữ liệu yêu cầu xác nhận, đóng cuối mở tab trống. |
| AC-INV2-38 / TC-INV2-38 | 107–110 | Chuyển mode/draft | Chuyển giữ hàng/giá/khách, cảnh báo dữ liệu không tương thích; draft không posting/mã chính thức; reload Pending. |
| AC-INV2-39 / TC-INV2-39 | 111–113 | Chọn bảng giá | Mặc định chung, bảng phụ ngoài hiệu lực không áp dụng; có hàng thì preview, hủy giữ giá cũ; xác nhận cập nhật. |
| AC-INV2-40 / TC-INV2-40 | 114–115 | Merge và giá 0 | Dòng khác giá/note không gộp; thiếu giá không thành 0; giá 0 hợp lệ hoặc xác nhận có quyền. |
| AC-INV2-41 / TC-INV2-41 | 116–119 | Giảm giá và snapshot | T=1m D=100k → 900k; thử D âm/vượt trần; phân bổ đúng tổng, all-zero không chia 0, giá cũ không tự đổi. |
| AC-INV2-42 / TC-INV2-42 | 120–123 | Khách và phương thức | Khách lẻ trả đủ Nhanh/Thường hợp lệ; thiếu khách khi còn nợ không ghi nhận; tiền mặt/chuyển khoản; trả phần có khách cụ thể. |
| AC-INV2-43 / TC-INV2-43 | 124–125,129 | COD và doanh thu | P=930k, paid=500k, còn 430k; COD không là thực thu, phí thu hộ loại doanh thu, phân bổ chi tiết blocked. |
| AC-INV2-44 / TC-INV2-44 | 126–128 | Posting và trạng thái | Bán tại shop Hoàn thành khi ghi nhận; giao hàng Đang xử lý, không trừ tồn khi tạo; xuất một lần tại Đã lấy hàng (DEL-D54); retry không ghi trùng; integration blocked. |
| AC-INV2-45 / TC-INV2-45 | 130–131 | Lỗi/checkout | Giả lập lỗi xác nhận; giữ dữ liệu, không tạo chứng từ trùng; popup, nhiều phương thức, tiền thừa Pending. |

### 10.9. Phụ thuộc còn mở

Xem Dependency Register. Bán nhanh đã phân tích; popup checkout, nguồn KH đặt, ngân hàng, phân bổ thực thu/ship, COD, cọc, công nợ, giao hàng, hủy/sửa, trả hàng, tồn âm, RBAC, API/atomicity và kiểm thử vẫn là cổng phát hành. Không tái mở hai tab lịch sử tài chính. 03/12/2026: chốt 52 quyết định D80–131; cả ba mode có baseline chức năng giới hạn.

## Cập nhật liên module Đặt hàng 03/12/2026

BOOK-D43–45 thay giả định giữ hàng trước đây; đặt hàng không khóa tồn và KH đặt không giảm khả dụng. Xem [BOOK-001](../dat-hang/SCR-ORD-BOOK-001.md). Tiền đặt cọc không tạo phiếu thu trùng khi phân bổ hóa đơn. BOOK-002/003 đã chốt giới hạn; chính sách giao hàng và các nghiệp vụ hoãn vẫn Pending. Các quyết định Hóa đơn khác giữ nguyên.


## Bổ sung v1.0.2 — Hóa đơn từ phiếu đặt
[BOOK-003](../dat-hang/SCR-ORD-BOOK-003.md) là nguồn hợp đồng D101–114: mở tab nháp mới không thay đổi phiếu, kho hoặc tiền cọc; hóa đơn tham chiếu dòng gốc; chuyển toàn bộ phần chưa xử lý, phân bổ khoản thực nhận còn khả dụng một lần, không thu trùng. Bán tại shop xử lý đủ thì nguồn Hoàn thành; giao hàng chờ sự kiện xuất kho/trạng thái. Sau ghi nhận thành công mở in; Cancel không hoàn tác. Không mở partial, hoàn cọc, COD chưa chốt. Lối tắt đặt hàng D10 được dẫn sang BOOK-002; Sửa chữa vẫn ngoài phạm vi. Hai tab lịch sử tài chính Hóa đơn vẫn loại; kênh bán của Hóa đơn trực tiếp giữ theo D16.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

Popup thêm nhanh dùng cùng Customer ID/validation, loại nhóm khách; không đổi bố cục 3 mode hay các chức năng thanh toán hóa đơn độc lập.

Nguồn chuẩn: ../../../04-business-rules/customer-rules.md (BR-CUS).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff lập giao hàng khi đủ `shipment.create`, `shipment.view`, `invoice.create`, `customer.sensitive.view` (và quyền phụ thuộc). Không bán thiếu; COD được phép; thu trước cần `invoice.payment.collect`. Staff không giảm giá khi lập giao trực tiếp, giữ giảm giá đã chốt nếu chuyển từ phiếu đặt. Thêm khách nhanh chỉ khi có `customer.create`, dùng lại CustomerEditor và API khách hàng, nhập sẵn chuỗi tìm kiếm khi không có kết quả, cảnh báo trùng số, chọn hồ sơ cũ hoặc tạo mới, giữ giỏ/tab và gửi lặp không tạo hai khách.
