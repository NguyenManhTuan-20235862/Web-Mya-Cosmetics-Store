# Đề nghị nghiệm thu chặng 166 (PM-15)

**Chưa phải biên bản nghiệm thu.** Chủ dự án đã duyệt 18 tiêu chí hoãn ngày 25/12/2026; chưa nghiệm thu PM-15. Bản thử dùng dữ liệu mẫu; chưa chuyển dữ liệu, chưa in bằng máy thật, chưa đưa vào sử dụng chính thức.

| Mã việc | Đề nghị nghiệm thu? | Vì sao |
|---|---|---|
| BE-07 NCC | Chưa toàn phần | Tiền mua, nợ, khoản trả/hoàn đã khớp; còn thiếu lọc khoảng tổng mua và nợ. |
| BE-08 Nhập hàng | Đề nghị phần xử lý | Hai ví dụ tính tiền, thiếu giá, tồn âm/0/dương, trả tiền và quyền đều đã kiểm. |
| BE-09 Trả nhập | Đề nghị phần xử lý | Trả đúng giá gốc, số lượng còn được trả, nợ/quỹ và tồn; không sửa giá bán. |
| BE-10 Kiểm kho | Đề nghị phần xử lý | Số 0 khác chưa đếm; lỗi ở dòng thứ hai không đổi kho; tồn và báo cáo khớp. |
| BE-11 Thẻ kho | Chưa toàn phần | Số tồn và xuất danh sách đã khớp; còn thiếu đường dẫn chứng từ giao/nhận trả; chỉnh vốn độc lập chưa mở. |
| BE-12 Giá | Chưa toàn phần | Tính giá, hiệu lực và giá hóa đơn cũ đã kiểm; còn điều kiện người tạo và cảnh báo/giới hạn bảng giá. |
| BE-42 Trạng thái hàng | Đề nghị phần xử lý | Hàng ngừng bán không bán mới, vẫn nhập/kiểm; phiếu đặt đang mở vẫn xử lý tiếp. Màn nhập hàng và kiểm kho đã có cảnh báo; phiếu đặt và đơn giao còn thiếu. |
| FE-03 Hàng hóa | Chưa toàn phần | Đã kiểm quy đổi, cột, giá riêng, quyền; còn phần giao diện và liên kết nguồn. |
| FE-05 NCC | Chưa toàn phần | Thêm/sửa/lịch sử đã bấm; một số cảnh báo, xuất và thử đồng thời còn thiếu. |
| FE-06 Nhập hàng | Chưa toàn phần | Đã nhập thật, thử Excel và lưu lại; còn điều kiện danh sách, quyền và kiểm hàng mới. |
| FE-07 Trả nhập | Chưa toàn phần | Nguồn, số lượng, sao chép đã thử; còn cột giá trị, phân trang và thao tác đồng thời. |
| FE-08 Kiểm kho | Chưa toàn phần | Đã cân bằng, tải bản in, sao chép; còn bộ lọc/cột và quyền xem liên kết chưa đủ. |
| FE-09 Giá | Chưa toàn phần | Đã bấm công thức, bỏ qua giữ giá, còn chọn nhiều bảng và xem trước giá giỏ hàng. |
| FE-40 Quản lý hàng | Chưa toàn phần | Đã kiểm điều kiện xóa, ngừng/kích hoạt và xuất; còn các mục HH mở, chưa có dữ liệu thực. |
| TEST-02 | Chưa đề nghị toàn phần | Các phép kiểm hàng, mua và tiền đã có bằng chứng; còn tiêu chí kiểm tay/thiếu màn. |
| TEST-03 | Chưa đề nghị toàn phần | Bản mẫu 12 việc đạt, 4 loại PDF Staff mở được; chưa khách dùng thử đủ và in máy thật. |

**Kết quả mẫu:** 12/12 việc qua trình duyệt, tồn 3.499 đúng thẻ kho; quỹ 755.000đ; nợ POS 50.000đ. Có 18 tiêu chí kiểm tay chưa đủ điều kiện xác nhận và 46 tiêu chí thiếu giao diện. Một màn hóa đơn còn chậm hơn mốc 0,5 giây.

Xem [bàn giao đầy đủ](stage-166-handoff.md) để xem lỗi đã sửa và các mục đã hoãn. Chưa đề nghị đóng PM-15 toàn bộ.
