# Kịch bản dùng thử web Store

**Chỉ dùng dữ liệu mẫu.** Không nhập thông tin khách thật, không thu/chi tiền thật, không liên kết ngân hàng thật. Dùng địa chỉ bản thử do Admin cấp; đăng nhập đúng tài khoản, không chia sẻ mật khẩu. Kiểm tra có băng “Bản dùng thử, dữ liệu mẫu” trước khi làm. Nếu không thấy băng thì dừng.

| Tài khoản mẫu | Phạm vi thực hiện trong bản thử |
|---|---|
| trial-staff | Bán tại quầy, phiếu đặt, thêm khách, xem/in hóa đơn theo quyền |
| trial-delivery | Quyền như Staff tại quầy, thêm lập và xử lý vận đơn của mình/phụ trách, nhận hàng khách trả |
| trial-admin | Toàn bộ nghiệp vụ thử, gồm COD, hoàn tiền, bán thiếu, công nợ, mua hàng, cân bằng kho, quỹ, thiết lập giá, báo cáo |

## Cách làm và ghi kết quả

- Dùng bản thử mới đặt lại, làm theo thứ tự 01 đến 27, không bỏ qua các bước có liên quan (04 → 05 → 06 → 07; 09 → 14; 16 → 17 → 18). Có thể chia hai buổi: 01–15 là việc hằng ngày, 16–27 là chức năng mới. Các số dưới đây là ví dụ với dữ liệu mẫu mới và đơn vị **Hộp** của TRIAL-001. Nếu giá/tồn khác, đọc số thực tế trên màn và ghi lại trước/sau, không cố nhập số cũ. Chứng từ sinh theo ngày hiện tại, không cho lùi ngày.
- Trước việc 01, Admin ghi tồn TRIAL-001, số dư tất cả quỹ, nợ Khách mẫu A và nợ Nhà cung cấp mẫu A; ghi mã chứng từ phát sinh và số sau từng việc. Sau việc 15, xem lại báo cáo theo cùng ngày và quỹ. Số chênh lệch phải giải thích được bằng chứng từ; không tự sửa/xóa dữ liệu đã ghi.
- Đánh dấu một kết quả cho mỗi việc: **Đạt** nếu thao tác và kết quả khớp, **Vướng** nếu không làm được hoặc kết quả khác; ghi mã chứng từ, màn hình, bước vướng, số mong đợi/thực tế và góp ý. Chưa thử thì để trống. Mẫu in hai trang: [Phiếu ghi góp ý](phieu-gop-y-dung-thu.html) (mở HTML trong trình duyệt, in A4).
- Ghi nhận/lưu một lần, đợi thông báo. Nếu không biết đã lưu chưa, mở danh sách tìm mã hoặc dùng chức năng thử lại của yêu cầu cũ chứ không lập lần hai. Nếu gặp lỗi, ghi lại trước khi nhờ Admin hỗ trợ; không tự đổi quyền hoặc đặt lại dữ liệu.

## 01. Bán tại quầy (Staff)

1. Bấm **Bán hàng** trên thanh menu, tìm TRIAL-001, chọn đúng đơn vị Hộp, số lượng 1. Nếu thêm SKU/đơn vị khác trong giỏ, hàng mới nằm đầu giỏ; thêm lại đúng mã/đơn vị thì tăng lượng dòng đó. Có thể kiểm thử sắp xếp trên giỏ trước khi giữ đúng 1 Hộp cho ca bán.
2. Kiểm tổng (mẫu 100.000đ), nhập **Tiền mặt khách đưa** bằng số cần thu, tích xác nhận tiền đã nhận, bấm **Thanh toán**.
3. Ghi mã HD, kiểm tồn giảm 1 Hộp và quỹ tăng đúng tiền hàng. Mở Hóa đơn để xem bản in nếu có quyền.

## 02. Thêm khách nhanh (Staff)

1. Trong giỏ POS mới đang có hàng, tìm một tên mẫu chưa có.
2. Bấm **Thêm khách**, nhập tên và số điện thoại mẫu chưa dùng, ví dụ 0000000066; **Lưu**.
3. Kiểm khách đã được chọn, hàng/giá/tab vẫn còn. Thử thêm khách nữa với cùng số; chọn hồ sơ đã có khi được báo trùng. Chỉ có một khách mới; không ghi hóa đơn ở việc này.

## 03. Đặt hàng (Staff)

1. Vào **Đơn hàng → Đặt hàng**, bấm nút **Đặt hàng**.
2. Chọn Khách mẫu A (TRIAL-KH1), tìm TRIAL-001, thêm 1 Hộp, nhập ghi chú.
3. Bấm **Đặt hàng**. Ghi mã DH; tồn/quỹ không đổi. Không tự nhận cọc nếu không có quyền.

## 04. Giao hàng (Staff giao nhận)

1. Vào POS → **Bán giao hàng**, chọn TRIAL-001, 1 Hộp và Khách mẫu A.
2. Nhập người nhận, điện thoại, địa chỉ hoàn toàn mẫu; phí giao 20.000đ. Không tích **Đã nhận tiền trước khi giao** để thử COD (chưa thu tiền).
3. Xác nhận **Lập hóa đơn giao hàng**; ghi mã HD/VD. Mở VD trong **Đơn hàng → Vận đơn**, bấm **Cập nhật trạng thái**, chọn, tích xác nhận rồi **Lưu trạng thái** lần lượt: Đang lấy hàng → Đã lấy hàng → Đang giao hàng → Giao thành công.
4. Kiểm tồn chỉ giảm 1 Hộp lúc Đã lấy hàng; quỹ chưa đổi. Staff quầy không có menu Vận đơn nếu chưa cấp quyền. Xem **Quản lý giao hàng**, thử kỳ nhanh Hôm nay, Hôm qua, 7 ngày (mặc định), Tháng này, Tháng trước và Tùy chọn nếu được cấp quyền (nếu không, nhờ Admin xem). Bấm cảnh báo tồn đọng để mở danh sách liên quan; cảnh báo có thể gồm đơn ngoài kỳ.

## 05. Xác nhận COD (Admin)

1. Vào **Đơn hàng → Vận đơn → Xác nhận COD**, chọn VD đã giao của việc 04.
2. Chọn Ngân hàng mẫu, nhập tham chiếu mẫu, đối chiếu số hãng nộp và phí hãng. Ví dụ COD 120.000đ, tiền thực vào quỹ 115.000đ, phí hãng đã trừ 5.000đ.
3. Tích đã thực nhận, bấm **Ghi COD vào Sổ quỹ**. Kiểm COD giảm theo số gộp, phí được ghi riêng, quỹ tăng 115.000đ; không ghi lại ở Hóa đơn.

## 06. Nhận hàng trả (Staff giao nhận)

1. Mở VD từ việc 04 đã được xác nhận COD ở việc 05. Chọn tab **Trả hàng**, nhập lượng 1 Hộp còn bán được và lý do mẫu.
2. Tích đã nhận hàng còn bán được rồi **Ghi nhận hàng trả**.
3. Ghi mã TH; kiểm tồn tăng một lần đúng 1 Hộp, còn khoản phải hoàn để Admin xử lý. Staff không tự chi quỹ.

## 07. Hoàn tiền (Admin)

1. Mở lại đúng VD và phiếu TH ở việc 06.
2. Chọn **Nguồn hoàn**, Quỹ thực chi (Ngân hàng mẫu), nhập tiền thực hoàn đúng giá hàng trả (mẫu 100.000đ, không gồm phí giao).
3. Nhập lý do mẫu, tích xác nhận và **Ghi phiếu chi**. Kiểm quỹ giảm đúng 100.000đ, Còn phải hoàn 0, tồn không tăng lại.

## 08. Thu nợ (Admin)

1. Mở Khách hàng → Khách mẫu A (TRIAL-KH1) → tab **Nợ cần thu từ khách**; đọc số nợ POS trước khi thu (mẫu 70.000đ).
2. Chọn **Thanh toán**, nhập 20.000đ, chọn Quỹ mẫu và nhập ghi chú mẫu.
3. Bấm **Tạo phiếu thu** rồi đồng ý hộp “Xác nhận ghi công nợ?”. Kiểm nợ POS giảm đúng 20.000đ (còn 50.000đ), quỹ tăng tương ứng, tồn không đổi.

## 09. Nhập hàng (Admin)

1. Vào **Mua hàng → Nhập hàng**, bấm nút **Nhập hàng**, chọn Nhà cung cấp mẫu A và kho dùng thử, tìm TRIAL-001.
2. Nhập 2 Hộp, đơn giá nhập 50.000đ/Hộp, không giảm giá. **Hoàn thành**, nhập Tiền trả ngay 0 và **Xác nhận nhập kho**.
3. Ghi mã phiếu nhập để dùng lại ở việc 14; tồn tăng 2 Hộp, nợ NCC tăng 100.000đ, quỹ không đổi.

## 10. Kiểm kho (Admin)

1. Vào **Hàng hóa → Kiểm kho**, bấm nút **Kiểm kho**, tìm và chọn TRIAL-001. Ghi tồn hiện tại, nhập thực tế bằng tồn cộng 1 Hộp (giả lập phát hiện thừa), ghi chú mẫu.
2. Kiểm chênh lệch và giá trị dự kiến. **Lưu tạm** chưa đổi tồn; mở phiếu, bấm **Cân bằng kho → Xác nhận cân bằng**.
3. Ghi mã KK, kiểm trạng thái **Đã cân bằng kho** và thẻ kho tăng đúng 1 Hộp, quỹ không đổi. Không sửa phiếu đã cân bằng.

## 11. Chốt quỹ (Admin)

1. Mở **Sổ quỹ**, chọn ngày thử và quỹ, hoặc chọn **Tổng quỹ** để xem tất cả quỹ. Kiểm bộ lọc **Đã thanh toán**, **Đã hủy**.
2. Đối chiếu phiếu thu/chi của các việc trước. Chi là số âm; **Quỹ đầu kỳ + Tổng thu + Tổng chi = Tồn quỹ theo sổ**. Lọc trạng thái chỉ đổi danh sách và tổng theo bộ lọc, không đổi bốn ô tổng theo quỹ/kỳ.
3. Nếu muốn kiểm thêm **Lưu và in**: chỉ sau khi đã hoàn tất các việc và lưu số đối chiếu, lập một phiếu thu/chi mẫu riêng, chọn **Lưu và in**. Nếu bản PDF đang tạo/cửa sổ bị chặn hoặc hủy hộp thoại in, mở lại mã phiếu đã ghi để in, không lập phiếu mới. Ghi kết quả và tiền phát sinh riêng, không cộng vào mốc đối chiếu 15 việc.

## 12. Xem báo cáo (Admin)

1. Mở **Báo cáo → Cuối ngày**, chọn ngày thử. Chọn lần lượt Bán hàng, Hàng hóa, Thu chi.
2. Doanh thu Bán hàng là theo ngày ghi nhận hóa đơn; cột Đã thu là tiền hàng phân bổ đến lúc lập báo cáo. Kiểm Hàng hóa theo giao dịch, không nhầm hàng trả với xuất thêm.
3. Mở **Tổng quan** so tiền hàng thực thu sau hoàn tiền, kể cả thu nợ hóa đơn cũ; không đồng nhất doanh thu ngày bán với thực thu. Phí giao không phải doanh thu; phí hãng ghi chi riêng. Báo cáo Thu chi phải khớp Sổ quỹ cùng kỳ.

## 13. Đổi bảng giá trong giỏ (Admin)

1. Vào **Hàng hóa → Thiết lập giá**, bấm nút **Bảng giá**. Nhập tên mẫu “Giá dùng thử A”, chọn **Áp dụng**, **Lưu**. Bấm **Chọn từng mặt hàng**, tìm TRIAL-001, đúng Hộp, thêm theo giá chung; sửa giá của bảng A từ 100.000đ thành 120.000đ và lưu giá.
2. Tạo thêm bảng phụ “Giá dùng thử B” (để trống mặt hàng). Ở khung **Bảng giá** bên trái, chọn cả hai bảng rồi **Áp dụng**: danh sách hiển thị Giá chung, Giá A 120.000đ và ô trống Giá B cho TRIAL-001/Hộp. Bỏ chọn một bảng sẽ ẩn cột tương ứng, không đổi giá. Không sửa giá khác.
3. Mở POS, thêm 1 Hộp TRIAL-001 tại bảng chung, đổi **Bảng giá** sang Giá dùng thử A. Hộp **So sánh bảng giá** hiện giá/tổng cũ và mới: chọn **Bỏ qua**, kiểm giỏ còn đúng hàng, lượng và giá cũ, chưa ghi sổ.
4. Chọn lại bảng A rồi **Xác nhận đổi bảng giá**. Kiểm giỏ giữ lượng, giá/tổng đổi đúng 120.000đ. Nếu chọn bảng thiếu giá đúng SKU/đơn vị, hệ thống chặn đổi; không tự lấy giá chung. Trở lại bảng A đúng giá, nhập tiền mặt vừa đủ, tích xác nhận và **Thanh toán**. Ghi mã HD; tồn giảm 1 Hộp, quỹ tăng 120.000đ.

## 14. Trả hàng nhập (Admin)

1. Mở phiếu nhập hoàn thành ở việc 09; bấm **Trả hàng nhập**.
2. Chọn TRIAL-001, nhập lượng trả 1 Hộp. Đọc giá nhập trước giảm, giá trả đã giảm và **Nhà cung cấp cần trả**: 50.000đ. Chờ bản tính tải xong; chưa lưu thì tồn/nợ/quỹ không đổi.
3. **Lưu tạm → Hoàn thành**, đọc bản tính rồi **Xác nhận trả hàng**. Ghi mã phiếu và kiểm trạng thái Đã trả hàng, tồn giảm 1 Hộp, nợ NCC giảm 50.000đ do phiếu gốc chưa trả tiền; quỹ không đổi.

## 15. Kiểm kho theo nhóm (Admin)

1. Mở lập phiếu kiểm kho mới, bấm nút chọn nhóm hàng, chọn Chăm sóc da mẫu (bao gồm nhóm con), tìm TRIAL-001. Kiểm kết quả lọc; dùng Xem thêm nếu chưa thấy hàng.
2. Ghi tồn hiện tại, nhập thực tế bằng đúng số tồn; xem **Kiểm gần đây** và giá trị chênh lệch dự kiến 0. Lưu tạm.
3. **Cân bằng kho → Xác nhận cân bằng**. Ghi mã KK, kiểm **Đã cân bằng kho**; tồn, nợ và quỹ đều không đổi vì không có chênh lệch.

## 16. Hai giá cho cùng một mã (Admin)

1. Mở **Bán hàng**, thêm TRIAL-002 (Hộp), số lượng 1. Bấm nút **Thêm dòng riêng** ở cuối dòng hàng.
2. Ở dòng thứ hai, bấm vào giá, sửa **Đơn giá** thành 90.000đ. Tổng phải là **190.000đ**. Nếu giá thấp hơn giá vốn thì có cảnh báo nhưng vẫn bán được.
3. Khách đưa 190.000đ, xác nhận, **Thanh toán**. Ghi mã HD để dùng ở việc 17. Tồn TRIAL-002 giảm 2, quỹ tăng 190.000đ.
4. Nhân viên (Staff) không có ô sửa đơn giá.

## 17. Đổi hàng (Admin)

1. Vào **Đơn hàng → Trả hàng**, bấm nút **Trả hàng**. Nhập mã HD ở việc 16, bấm **Tìm kiếm** rồi **Chọn**.
2. TRIAL-002 có hai dòng. Nhập số lượng trả 1 ở một dòng. Ở ô **Tìm hàng đổi (F7)**, thêm TRIAL-004, số lượng 1; chênh lệch tự tính.
3. Xem **Tổng tiền hàng trả**: phải là 90.000đ. Nếu là 100.000đ thì bạn đang ở dòng kia, xóa số lượng và nhập vào dòng còn lại.
4. Khách trả thêm **10.000đ**. Nhập lý do, tích xác nhận, bấm **Trả hàng (F9)**. Hệ thống tạo một phiếu trả và một hóa đơn mới. Tồn TRIAL-002 tăng 1, TRIAL-004 giảm 1, quỹ tăng 10.000đ.

## 18. Trả nhanh, khách mất hóa đơn (Admin)

1. Vào **Đơn hàng → Trả hàng**, bấm nút **Trả hàng → Trả nhanh**, tìm TRIAL-002, số lượng 1, giá trả lại 50.000đ.
2. Chọn Quỹ mẫu, nhập lý do (bắt buộc), tích xác nhận, bấm **Trả hàng (F9)**.
3. Tồn TRIAL-002 tăng 1, quỹ giảm 50.000đ. Công nợ của khách không đổi. Staff không có nút này.

## 19. Gộp phiếu đặt và giao thiếu (Admin)

1. Lập phiếu đặt thứ nhất cho Khách mẫu C (TRIAL-KH3): 3 Hộp TRIAL-005, ô **Khách thanh toán** nhập 250.000đ, tích xác nhận đã nhận, bấm **Đặt hàng**.
2. Lập phiếu đặt thứ hai cũng cho Khách mẫu C: 1 Hộp TRIAL-005, bấm **Đặt hàng**.
3. Về danh sách, tích hai phiếu, bấm **Gộp đơn**, chọn phiếu thứ nhất làm phiếu chính, xác nhận. Có một phiếu mới 4 Hộp, cọc vẫn 250.000đ; quỹ không đổi.
4. Mở phiếu mới, **Xử lý đơn hàng → Bán tại quầy**. Sửa **Số lượng lấy**: dòng đặt 3 thì lấy 2, dòng đặt 1 thì lấy 0. Màn hiện khối **Kết thúc đơn đặt hàng**, nhập lý do. Tổng phải là **200.000đ**, trừ hết vào cọc, không thu thêm. Màn báo **Còn cọc chưa hoàn: 50.000đ**. Bấm **Tạo hóa đơn**.
5. Về danh sách, mở lại phiếu, tab **Đặt cọc**: **Tiền cọc còn lại** là 50.000đ. Chọn **Hoàn một khoản cọc**, chọn phiếu thu cọc, thử hoàn 60.000đ thì bị báo vượt; sửa lại 50.000đ, **Ghi hoàn cọc**.
6. Sau cả việc 19: tồn TRIAL-005 giảm 2, quỹ tăng 200.000đ.

## 20. Nhập khách hàng từ Excel (Admin)

1. Vào **Khách hàng → Import file → Tải mẫu Excel**. Điền hai khách mẫu, cố ý bỏ trống tên ở dòng thứ hai.
2. Chọn tệp, **Kiểm tra tệp**: phải báo đúng dòng và cột bị lỗi, không nhập khách nào.
3. Sửa tên rồi kiểm tra lại, xem danh sách trước, **Xác nhận nhập**. Có đúng hai khách mới. Nhập lại chính tệp đó thì bị báo trùng.
4. Nhà cung cấp làm tương tự ở **Mua hàng → Nhà cung cấp**. Công nợ trong tệp không được nhập.

## 21. Ảnh khách và doanh số theo kỳ (Admin)

1. Mở hồ sơ Khách mẫu A, thêm một ảnh bất kỳ dưới 2 MB (không dùng ảnh người thật), tải lại trang vẫn còn ảnh, rồi **Gỡ ảnh**.
2. Ở tab **Lịch sử bán/trả hàng**, phần **Doanh số theo kỳ**, chọn khoảng ngày thử (tối đa 31 ngày), **Xem doanh số**: có Tổng bán, Tổng trả và Doanh số thuần.

## 22. Người nộp tiền và hạch toán (Admin)

1. Sổ quỹ → **Phiếu thu**, chọn loại **Thu nhập khác**, Quỹ mẫu, 10.000đ.
2. Bấm **Chọn từ danh bạ → Thêm mới**, nhập tên mẫu, **Lưu và chọn**. Lúc này quỹ chưa đổi.
3. Nhập ghi chú, xác nhận, **Lưu**: quỹ tăng 10.000đ.
4. Mở phiếu vừa ghi, bấm **Chỉnh sửa**, bỏ tích **Hạch toán kết quả kinh doanh** và lưu. Số tiền quỹ không đổi.

## 23. Bốn nhóm báo cáo mới (Admin)

1. Vào **Báo cáo**, mở lần lượt **Đặt hàng**, **Khách hàng**, **Nhà cung cấp**, **Nhân viên**. Ở mỗi nhóm, thử đổi **Mối quan tâm**, chuyển giữa **Biểu đồ** và **Báo cáo**.
2. So một số bất kỳ với chứng từ bạn vừa lập. Xuất thử một tệp và mở bằng Excel.
3. Ghi lại: báo cáo nào bạn dùng hằng ngày, thiếu cột nào, thừa cột nào.

## 24. Khóa sổ (Admin)

1. Bấm bánh răng **Thiết lập → Khóa sổ và bảo mật**. Tích **Bật khóa sổ**, chọn **Ngày khóa** là hôm nay, **Lưu khóa sổ**, đọc hộp hỏi lại rồi đồng ý.
2. Mở một phiếu của ngày trước (hóa đơn, phiếu nhập hoặc phiếu quỹ) và thử hủy: bị chặn, kể cả Admin. Vẫn xem và in được.
3. Bán một đơn hôm nay vẫn được, nhưng không cần ghi đơn này để số đối chiếu không đổi.
4. Tắt khóa sổ: phải nhập lý do và nhập lại mật khẩu.

## 25. Nhập lại mật khẩu khi xuất file (Admin)

1. Cùng màn đó, bấm **Bật nhập lại mật khẩu**, chọn **Bật** ở hộp hỏi lại. Trang đăng nhập hiện ra để nhập lại mật khẩu.
2. Vào Hàng hóa, xuất một tệp: phải nhập lại mật khẩu mới tải được. In thì không hỏi.
3. Bấm **Tắt nhập lại mật khẩu** để tắt lại. Không cần thử nhập sai 5 lần, vì sẽ bị khóa xuất file 15 phút.

## 26. Đăng nhập hai lớp (Admin và Staff, cần điện thoại)

**Tùy chọn.** Cần một ứng dụng tạo mã, ví dụ Google Authenticator hoặc Microsoft Authenticator.

1. Admin mở **Đăng ký mã trên điện thoại và mã khôi phục**, quét mã QR và lưu mã khôi phục **trước**. Chưa đăng ký mà bật thì hệ thống từ chối.
2. Bấm **Bật bắt buộc hai lớp**, chọn **Bật** ở hộp hỏi lại rồi nhập lại mật khẩu. Mọi nhân viên bị đăng xuất.
3. Đăng nhập `trial-staff`: phải đăng ký mã rồi mới vào được. Đăng xuất, đăng nhập lại: hỏi mật khẩu và mã 6 số.
4. Thử xong, Admin bấm **Tắt bắt buộc hai lớp** và **Đặt lại hai lớp** cho nhân viên đó để người thử sau không vướng.

## 27. Đăng xuất nhân viên từ xa (Admin)

1. Để `trial-staff` đang đăng nhập ở trình duyệt khác.
2. Admin vào **Quản lý người dùng**, mở nhân viên đó, mục **Bảo mật**, bấm **Hai lớp và đăng xuất từ xa → Đăng xuất mọi nơi**.
3. Ở trình duyệt kia, tải lại trang: phải đăng nhập lại.

## Đối chiếu cuối lượt

Nếu làm đúng số ví dụ 01–15 trên dữ liệu mới, không làm thêm ca tùy chọn: tồn TRIAL-001 và tổng tồn về đúng mốc đầu; tổng quỹ tăng 255.000đ; nợ POS Khách mẫu A giảm 20.000đ; nợ Nhà cung cấp mẫu A tăng 50.000đ. Đây là **biến động dự kiến**, không phải số dư mở sổ thật. Mỗi quỹ/khách/NCC đối chiếu riêng chứng từ.

Buổi hai, chỉ tính các việc 16–22: tổng quỹ tăng thêm **360.000đ**; tổng tồn giảm **3** (TRIAL-002 về như cũ, TRIAL-004 giảm 1, TRIAL-005 giảm 2); không phát sinh nợ khách hay nợ nhà cung cấp. Việc 23–27 không làm đổi số nào.

Mở lại Báo cáo Cuối ngày, Tổng quan và Sổ quỹ sau mỗi buổi; ghi nhận nếu số không khớp.

### Kiểm thêm bản in từ phiếu đặt (khi cần nghiệm thu máy in)

Tách khỏi số đối chiếu 15 việc: dùng đúng phiếu DH ở việc 03. Admin lập hóa đơn từ phiếu đó một lần, xác nhận tiền mẫu còn phải thu, ghi mã HD. Đợi bản in sẵn sàng, mở PDF và in, bấm Hủy ở hộp thoại in. Mở lại đúng HD rồi in lại (nếu khách có máy in thử đã được phép sử dụng). Kiểm đúng mã, bố cục giấy, số lượng hóa đơn, tiền, nợ và tồn không đổi **sau bước lưu hóa đơn**, không lập hóa đơn khác để in. Không ghi “Đạt” nếu chưa thử trên thiết bị cần nghiệm thu.

## Chưa có trong bản thử

Đây là các phần ngoài bản thử hiện tại, không phải lỗi nếu không có nút/màn hình:

- Hóa đơn điện tử.
- Báo cáo tài chính (lãi lỗ tổng hợp).
- QR tự xác nhận đã nhận tiền; số trên Sổ quỹ/POS không tự đối soát ngân hàng.
- Không kết nối hãng giao thật, website nhận đơn thật hoặc dữ liệu thật.

Chỉ đánh dấu Đạt sau thao tác thực tế. Kết quả test kỹ thuật không thay việc khách xác nhận bản thử.
