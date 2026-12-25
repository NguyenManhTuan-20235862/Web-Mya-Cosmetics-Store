# Quyết định nghiệp vụ Tạo hóa đơn — INV2

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


79/79 đề xuất đã xác nhận, gồm các quyết định hoãn. Không phải 79 nghiệp vụ đã sẵn sàng chạy.

| ID | Quyết định | Trạng thái |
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

Kế thừa [Doanh thu](revenue-rules.md), [Thiết lập giá](pricing-rules.md), [Tồn kho](inventory-rules.md) và [Hóa đơn danh sách](invoice-list-rules.md). Không tái định nghĩa các công thức còn mở.

## Bán thường — D43–79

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

Xem mục 9 của SCR-ORD-INV-002; D49 làm rõ D07. Công thức checkout, rounding, posting và quyền chi tiết Pending.

## Quyết định bổ sung v1.0 — D80–131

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

Hợp đồng tính toán, posting và cổng an toàn: [đặc tả mục 10](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md). D102–131 bổ sung/thay phần chưa chốt ở D09,32,40,42,65,78–79; chi tiết chưa có ảnh vẫn Pending.

## Hợp đồng hóa đơn từ phiếu đặt — BOOK-D101–114
Nguồn [BOOK-003](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md). Tạo tab mới không ghi tồn, lượng nguồn hoặc cọc. Hóa đơn lưu tham chiếu phiếu/dòng; áp dụng cọc thực nhận chưa phân bổ một lần; phiếu thu mới chỉ cho khoản thực thu mới. Chuyển toàn bộ phần chưa xử lý, không bật partial; bán tại shop xử lý đủ thì hoàn thành nguồn; giao hàng xuất kho tại Đã lấy hàng (DEL-D54). Print/Cancel chỉ ảnh hưởng in. Không thay quy tắc Kênh bán tạo hóa đơn trực tiếp, không tái mở tab lịch sử tài chính đã loại khỏi Hóa đơn.

## Nguồn dữ liệu trả hàng bán

SRET-D46–70 yêu cầu giữ dòng nguồn, UOM/hệ số, giá ròng sau giảm giá, thực thu, phần đã phân bổ cọc và cost tại sự kiện xuất thật cho RET-002; không tái ghi snapshot lịch sử khi trả. Hợp đồng API, cost nhiều sự kiện, COD và posting giao hàng còn Pending. [BR-SRET](sales-return-rules.md)

## Liên kết Vận đơn — SHIP-D04–07,46,64–82

Hóa đơn giao hàng được ghi nhận thành công sinh một vận đơn giao đi nội bộ, mã tự sinh duy nhất, liên kết nguồn và snapshot người nhận/kiện. Bán tại shop và hóa đơn đang lập không sinh vận đơn. DEL-D54–64 bổ sung mốc xuất kho tại Đã lấy hàng, không thay phần bán tại shop. Trạng thái giao và COD dùng chung nguồn với Vận đơn, không tự nhận tiền khi giao thành công. [BR-SHIP](shipment-rules.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

Form thêm khách dùng chung BR-CUS, không nhóm; khách inactive không bán mới, khách lẻ không công nợ không định danh. Phiếu thu, COD và cọc không ghi trùng; snapshot địa chỉ.

Nguồn chuẩn: customer-rules.md (BR-CUS).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Hóa đơn thu phần tiền thực nhận, ghi nợ toàn bộ không sinh thu; cọc đã phân bổ không thu lại. COD xác nhận vào quỹ qua handler chung từ INV/SHIP, không theo trạng thái giao. Ví điện tử mới ngoài phạm vi Sổ quỹ; không tự remap lịch sử. Nhiều phương thức/thẻ, ship và cutoff Pending. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff lập giao hàng khi đủ `shipment.create`, `shipment.view`, `invoice.create`, `customer.sensitive.view` (và quyền phụ thuộc). Không bán thiếu; COD được phép; thu trước cần `invoice.payment.collect`. Staff không giảm giá khi lập giao trực tiếp, giữ giảm giá đã chốt nếu chuyển từ phiếu đặt. Thêm khách nhanh chỉ khi có `customer.create`, dùng lại CustomerEditor và API khách hàng, nhập sẵn chuỗi tìm kiếm khi không có kết quả, cảnh báo trùng số, chọn hồ sơ cũ hoặc tạo mới, giữ giỏ/tab và gửi lặp không tạo hai khách.
