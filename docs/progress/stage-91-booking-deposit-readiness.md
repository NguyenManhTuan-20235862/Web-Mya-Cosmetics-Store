# Chặng 91 · Kiểm tra nền đặt cọc và hoàn cọc

**Chủ shop đã nghiệm thu kết quả rà soát ngày 20/12/2026.** Việc nhận và hoàn cọc vẫn chờ Sổ quỹ. Xem [tổng hợp chặng 87–92](stage-92-booking-pos-handoff.md).

**Chưa mở đặt cọc và hoàn cọc.** Đã đối chiếu BOOK-D82–92, BOOK-D104–106, ADR 0013, ADR 0014 và mô hình Sổ quỹ đang chạy.

- Nguồn tiền mặt POS hiện chỉ cho một bút toán dương theo hóa đơn hoặc âm theo phiếu trả. Hai cột tham chiếu có CHECK loại trừ nhau. Không có nguồn Phiếu đặt, phân bổ cọc sang hóa đơn hay dòng hoàn/giữ cọc được xác minh. Luồng tiền nhập hàng dùng chứng từ nguồn khác; không thể mượn tham chiếu của nó.
- Không có đường đi ghi nhận chuyển khoản thực nhận theo tài khoản ngân hàng và đối soát. Không tạo phiếu thu/chi thử để báo đã thu hoặc hoàn tiền. Không hiện giá trị cọc “0” như một số dư đã xác minh.
- Để mở: cần PT theo phiếu và từng sự kiện thực nhận; số khả dụng theo nguồn sau phân bổ; PC hoàn cọc hoặc lý do giữ cọc do Admin; tất cả khóa nguồn, chống gửi lặp, kiểm tra số dư và xử lý nguyên tử. Chỉ bật khi ca nhận cọc, hủy/hoàn, giữ cọc, chuyển hóa đơn không thu trùng và thiếu nguồn đều chạy trên DB thử.
- Chặng 92 chỉ được dùng quy trình POS thử đã thanh toán đủ, không cọc, không giao và không COD.
