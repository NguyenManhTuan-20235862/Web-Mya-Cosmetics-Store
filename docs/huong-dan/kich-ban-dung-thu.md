# Kịch bản dùng thử chặng 171

**Chỉ dùng dữ liệu mẫu.** Không nhập thông tin khách thật, không thu/chi tiền thật, không liên kết ngân hàng thật. Dùng địa chỉ bản thử do Admin cấp; đăng nhập đúng tài khoản, không chia sẻ mật khẩu. Kiểm tra có băng “Bản dùng thử, dữ liệu mẫu” trước khi làm. Nếu không thấy băng thì dừng.

| Tài khoản mẫu | Phạm vi thực hiện trong bản thử |
|---|---|
| trial-staff | Bán tại quầy, phiếu đặt, thêm khách, xem/in hóa đơn theo quyền |
| trial-delivery | Quyền như Staff tại quầy, thêm lập và xử lý vận đơn của mình/phụ trách, nhận hàng khách trả |
| trial-admin | Toàn bộ nghiệp vụ thử, gồm COD, hoàn tiền, bán thiếu, công nợ, mua hàng, cân bằng kho, quỹ, thiết lập giá, báo cáo |

## Cách làm và ghi kết quả

- Dùng bản thử mới đặt lại, làm theo thứ tự 01 đến 15, không bỏ qua các bước có liên quan (04 → 05 → 06 → 07; 09 → 14). Các số dưới đây là ví dụ với dữ liệu mẫu mới và đơn vị **Hộp** của TRIAL-001. Nếu giá/tồn khác, đọc số thực tế trên màn và ghi lại trước/sau, không cố nhập số cũ. Chứng từ sinh theo ngày hiện tại, không cho lùi ngày.
- Trước việc 01, Admin ghi tồn TRIAL-001, số dư tất cả quỹ, nợ Khách mẫu A và nợ Nhà cung cấp mẫu A; ghi mã chứng từ phát sinh và số sau từng việc. Sau việc 15, xem lại báo cáo theo cùng ngày và quỹ. Số chênh lệch phải giải thích được bằng chứng từ; không tự sửa/xóa dữ liệu đã ghi.
- Đánh dấu một kết quả cho mỗi việc: **Đạt** nếu thao tác và kết quả khớp, **Vướng** nếu không làm được hoặc kết quả khác; ghi mã chứng từ, màn hình, bước vướng, số mong đợi/thực tế và góp ý. Chưa thử thì để trống. Mẫu in một trang: [Phiếu ghi góp ý](phieu-gop-y-dung-thu.html) (mở HTML trong trình duyệt, in A4).
- Ghi nhận/lưu một lần, đợi thông báo. Nếu không biết đã lưu chưa, mở danh sách tìm mã hoặc dùng chức năng thử lại của yêu cầu cũ chứ không lập lần hai. Nếu gặp lỗi, ghi lại trước khi nhờ Admin hỗ trợ; không tự đổi quyền hoặc đặt lại dữ liệu.

## 01. Bán tại quầy (Staff)

1. Vào **Đơn hàng → Bán hàng POS**, tìm TRIAL-001, chọn đúng đơn vị Hộp, số lượng 1. Nếu thêm SKU/đơn vị khác trong giỏ, hàng mới nằm đầu giỏ; thêm lại đúng mã/đơn vị thì tăng lượng dòng đó. Có thể kiểm thử sắp xếp trên giỏ trước khi giữ đúng 1 Hộp cho ca bán.
2. Kiểm tổng (mẫu 100.000đ), nhập **Tiền mặt khách đưa** bằng số cần thu, tích xác nhận tiền đã nhận, bấm **Ghi nhận hóa đơn**.
3. Ghi mã HD, kiểm tồn giảm 1 Hộp và quỹ tăng đúng tiền hàng. Mở Hóa đơn để xem bản in nếu có quyền.

## 02. Thêm khách nhanh (Staff)

1. Trong giỏ POS mới đang có hàng, tìm một tên mẫu chưa có.
2. Bấm **Thêm khách**, nhập tên và số điện thoại mẫu chưa dùng, ví dụ 0000000066; **Lưu hồ sơ**.
3. Kiểm khách đã được chọn, hàng/giá/tab vẫn còn. Thử thêm khách nữa với cùng số; chọn hồ sơ đã có khi được báo trùng. Chỉ có một khách mới; không ghi hóa đơn ở việc này.

## 03. Đặt hàng (Staff)

1. Vào **Đơn hàng → Phiếu đặt → Lập phiếu đặt**.
2. Chọn Khách mẫu A (TRIAL-KH1), tìm TRIAL-001, thêm 1 Hộp, nhập ghi chú.
3. **Lưu phiếu tạm**; mở phiếu, bấm **Mở phiếu đặt**. Ghi mã DH; tồn/quỹ không đổi. Không tự nhận cọc nếu không có quyền.

## 04. Giao hàng (Staff giao nhận)

1. Vào POS → **Bán giao hàng**, chọn TRIAL-001, 1 Hộp và Khách mẫu A.
2. Nhập người nhận, điện thoại, địa chỉ hoàn toàn mẫu; phí giao 20.000đ. Không tích **Đã nhận tiền trước khi giao** để thử COD (chưa thu tiền).
3. Xác nhận **Lập hóa đơn giao hàng**; ghi mã HD/VD. Mở VD trong **Đơn hàng → Vận đơn**, chọn Hành động, xác nhận rồi lưu từng trạng thái: Đang lấy hàng → Đã lấy hàng → Đang giao hàng → Giao thành công.
4. Kiểm tồn chỉ giảm 1 Hộp lúc Đã lấy hàng; quỹ chưa đổi. Staff quầy không có menu Vận đơn nếu chưa cấp quyền. Xem **Quản lý giao hàng**, thử kỳ nhanh Hôm nay, Hôm qua, 7 ngày (mặc định), Tháng này, Tháng trước và Tùy chọn nếu được cấp quyền (nếu không, nhờ Admin xem). Bấm cảnh báo tồn đọng để mở danh sách liên quan; cảnh báo có thể gồm đơn ngoài kỳ.

## 05. Xác nhận COD (Admin)

1. Vào **Đơn hàng → Vận đơn → Xác nhận COD**, chọn VD đã giao của việc 04.
2. Chọn Ngân hàng mẫu, nhập tham chiếu mẫu, đối chiếu số hãng nộp và phí hãng. Ví dụ COD 120.000đ, tiền thực vào quỹ 115.000đ, phí hãng đã trừ 5.000đ.
3. Tích đã thực nhận, bấm **Ghi COD vào Sổ quỹ**. Kiểm COD giảm theo số gộp, phí được ghi riêng, quỹ tăng 115.000đ; không ghi lại ở Hóa đơn.

## 06. Nhận hàng trả (Staff giao nhận)

1. Mở VD từ việc 04 đã được xác nhận COD ở việc 05. Trong **Trả hàng của đơn giao**, nhập lượng 1 Hộp còn bán được và lý do mẫu.
2. Tích đã nhận hàng còn bán được rồi **Ghi nhận hàng trả**.
3. Ghi mã TH; kiểm tồn tăng một lần đúng 1 Hộp, còn khoản phải hoàn để Admin xử lý. Staff không tự chi quỹ.

## 07. Hoàn tiền (Admin)

1. Mở lại đúng VD và phiếu TH ở việc 06.
2. Chọn **Nguồn hoàn**, Quỹ thực chi (Ngân hàng mẫu), nhập tiền thực hoàn đúng giá hàng trả (mẫu 100.000đ, không gồm phí giao).
3. Nhập lý do mẫu, tích xác nhận và **Ghi phiếu chi**. Kiểm quỹ giảm đúng 100.000đ, Còn phải hoàn 0, tồn không tăng lại.

## 08. Thu nợ (Admin)

1. Mở Khách hàng → Khách mẫu A (TRIAL-KH1) → **Công nợ và lịch sử mua trả**; đọc số nợ POS trước khi thu (mẫu 70.000đ).
2. Chọn **Thu nợ**, nhập 20.000đ, lý do mẫu và Quỹ mẫu.
3. Bấm Xác nhận rồi đồng ý hộp “Xác nhận ghi công nợ?”. Kiểm nợ POS giảm đúng 20.000đ (còn 50.000đ), quỹ tăng tương ứng, tồn không đổi.

## 09. Nhập hàng (Admin)

1. Vào **Mua hàng → Nhập hàng → Lập phiếu nhập**, chọn Nhà cung cấp mẫu A và kho dùng thử, tìm TRIAL-001.
2. Nhập 2 Hộp, đơn giá nhập 50.000đ/Hộp, không giảm giá. **Hoàn thành**, nhập Tiền trả ngay 0 và **Xác nhận nhập kho**.
3. Ghi mã phiếu nhập để dùng lại ở việc 14; tồn tăng 2 Hộp, nợ NCC tăng 100.000đ, quỹ không đổi.

## 10. Kiểm kho (Admin)

1. Vào **Kiểm kho → Lập phiếu kiểm kho**, tìm và chọn TRIAL-001. Ghi tồn hiện tại, nhập thực tế bằng tồn cộng 1 Hộp (giả lập phát hiện thừa), ghi chú mẫu.
2. Kiểm chênh lệch và giá trị dự kiến. **Lưu tạm** chưa đổi tồn; mở phiếu, bấm **Cân bằng kho → Xác nhận cân bằng**.
3. Ghi mã KK, kiểm trạng thái Đã cân bằng và thẻ kho tăng đúng 1 Hộp, quỹ không đổi. Không sửa phiếu đã cân bằng.

## 11. Chốt quỹ (Admin)

1. Mở **Sổ quỹ**, chọn ngày thử và quỹ, hoặc **Xóa bộ lọc** để xem tất cả quỹ/toàn kỳ. Kiểm bộ lọc Đã ghi sổ/Đã hủy/Tất cả.
2. Đối chiếu phiếu thu/chi của các việc trước. Chi là số âm; **Đầu kỳ + Thu + Chi = Cuối kỳ**. Lọc trạng thái chỉ đổi danh sách và tổng theo bộ lọc, không đổi bốn ô tổng theo quỹ/kỳ.
3. Nếu muốn kiểm thêm **Lưu và in**: chỉ sau khi đã hoàn tất 15 việc và lưu số đối chiếu, lập một phiếu thu/chi mẫu riêng, chọn **Lưu và in**. Nếu bản PDF đang tạo/cửa sổ bị chặn hoặc hủy hộp thoại in, mở lại mã phiếu đã ghi để in, không lập phiếu mới. Ghi kết quả và tiền phát sinh riêng, không cộng vào mốc đối chiếu 15 việc.

## 12. Xem báo cáo (Admin)

1. Mở **Báo cáo → Cuối ngày**, chọn ngày thử. Chọn lần lượt Bán hàng, Hàng hóa, Thu chi.
2. Doanh thu Bán hàng là theo ngày ghi nhận hóa đơn; cột Đã thu là tiền hàng phân bổ đến lúc lập báo cáo. Kiểm Hàng hóa theo giao dịch, không nhầm hàng trả với xuất thêm.
3. Mở **Tổng quan** so tiền hàng thực thu sau hoàn tiền, kể cả thu nợ hóa đơn cũ; không đồng nhất doanh thu ngày bán với thực thu. Phí giao không phải doanh thu; phí hãng ghi chi riêng. Báo cáo Thu chi phải khớp Sổ quỹ cùng kỳ.

## 13. Đổi bảng giá trong giỏ (Admin)

1. Từ Hàng hóa, mở **Thiết lập giá**. Trong **Tạo bảng giá phụ**, nhập tên mẫu “Giá dùng thử A”, tích Áp dụng, bấm Tạo bảng giá. Mở **Xem mặt hàng**, lọc TRIAL-001, đúng Hộp, chọn **Thêm theo giá chung**; sửa Giá riêng từ 100.000đ thành 120.000đ và lưu giá.
2. Tạo thêm bảng phụ “Giá dùng thử B” (để trống mặt hàng), đóng phần Xem mặt hàng nếu đang mở. Tích So sánh của cả hai bảng: danh sách hiển thị Giá chung, Giá A 120.000đ và ô trống Giá B cho TRIAL-001/Hộp. Bỏ chọn một bảng sẽ ẩn cột tương ứng, không đổi giá. Không sửa giá khác.
3. Mở POS, thêm 1 Hộp TRIAL-001 tại bảng chung, đổi **Bảng giá** sang Giá dùng thử A. Hộp **So sánh bảng giá** hiện giá/tổng cũ và mới: chọn **Hủy**, kiểm giỏ còn đúng hàng, lượng và giá cũ, chưa ghi sổ.
4. Chọn lại bảng A rồi **Xác nhận đổi bảng giá**. Kiểm giỏ giữ lượng, giá/tổng đổi đúng 120.000đ. Nếu chọn bảng thiếu giá đúng SKU/đơn vị, hệ thống chặn đổi; không tự lấy giá chung. Trở lại bảng A đúng giá, nhập tiền mặt vừa đủ, tích xác nhận và **Ghi nhận hóa đơn**. Ghi mã HD; tồn giảm 1 Hộp, quỹ tăng 120.000đ.

## 14. Trả hàng nhập (Admin)

1. Mở phiếu nhập hoàn thành ở việc 09; bấm **Trả hàng từ phiếu này**.
2. Chọn TRIAL-001, nhập lượng trả 1 Hộp. Đọc giá nhập trước giảm, giá trả đã giảm và **Tổng thành tiền dự kiến**: 50.000đ. Chờ bản tính tải xong; chưa lưu thì tồn/nợ/quỹ không đổi.
3. **Lưu tạm → Hoàn thành**, đọc bản tính rồi **Xác nhận trả hàng**. Ghi mã phiếu và kiểm trạng thái Đã trả hàng, tồn giảm 1 Hộp, nợ NCC giảm 50.000đ do phiếu gốc chưa trả tiền; quỹ không đổi.

## 15. Kiểm kho theo nhóm (Admin)

1. Mở lập phiếu kiểm kho mới, chọn **Nhóm hàng tìm SKU** là Chăm sóc da mẫu (bao gồm nhóm con), tìm TRIAL-001. Kiểm kết quả lọc; dùng Xem thêm nếu chưa thấy hàng.
2. Ghi tồn hiện tại, nhập thực tế bằng đúng số tồn; xem **Kiểm gần đây** và giá trị chênh lệch dự kiến 0. Lưu tạm.
3. **Cân bằng kho → Xác nhận cân bằng**. Ghi mã KK, kiểm Đã cân bằng; tồn, nợ và quỹ đều không đổi vì không có chênh lệch.

## Đối chiếu cuối lượt

Nếu làm đúng số ví dụ 01–15 trên dữ liệu mới, không làm thêm ca tùy chọn: tồn TRIAL-001 và tổng tồn về đúng mốc đầu; tổng quỹ tăng 255.000đ; nợ POS Khách mẫu A giảm 20.000đ; nợ Nhà cung cấp mẫu A tăng 50.000đ. Đây là **biến động dự kiến**, không phải số dư mở sổ thật. Mỗi quỹ/khách/NCC đối chiếu riêng chứng từ. Mở lại Báo cáo Cuối ngày, Tổng quan và Sổ quỹ sau việc 15; ghi nhận nếu số không khớp.

### Kiểm thêm bản in từ phiếu đặt (khi cần nghiệm thu máy in)

Tách khỏi số đối chiếu 15 việc: dùng đúng phiếu DH ở việc 03. Admin lập hóa đơn từ phiếu đó một lần, xác nhận tiền mẫu còn phải thu, ghi mã HD. Đợi bản in sẵn sàng, mở PDF và in, bấm Hủy ở hộp thoại in. Mở lại đúng HD rồi in lại (nếu khách có máy in thử đã được phép sử dụng). Kiểm đúng mã, bố cục giấy, số lượng hóa đơn, tiền, nợ và tồn không đổi **sau bước lưu hóa đơn**, không lập hóa đơn khác để in. Không ghi “Đạt” nếu chưa thử trên thiết bị cần nghiệm thu.

## Chưa có trong bản thử

Đây là các phần ngoài bản thử hiện tại, không phải lỗi nếu không có nút/màn hình:

- Hóa đơn điện tử.
- Bốn báo cáo: Đặt hàng, Khách hàng, Nhà cung cấp, Nhân viên.
- Nhập danh sách khách hàng từ file (chờ chuyển dữ liệu).
- QR tự xác nhận đã nhận tiền; số trên Sổ quỹ/POS không tự đối soát ngân hàng.
- Không kết nối hãng giao thật, website nhận đơn thật hoặc dữ liệu thật.

Chỉ đánh dấu Đạt sau thao tác thực tế. Kết quả test kỹ thuật không thay việc khách xác nhận bản thử.
