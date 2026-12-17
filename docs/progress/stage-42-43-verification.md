# Chặng 42–43 · Nhà cung cấp · 17/12/2026

## Chặng 42 — Phiếu nhập và lịch sử

- Có thể chọn nhà cung cấp hiện có hoặc tạo mới ngay trong form Nhập hàng. Form dùng chung với trang danh bạ. Tạo thành công tự chọn nhà cung cấp mới, giữ dòng SKU, đơn vị, số lượng, đơn giá và ghi chú; lỗi không xóa dữ liệu đang nhập.
- API nhận đúng một UUID từ danh bạ hoặc tên nhập tay tương thích cũ. Dùng UUID cần đồng thời quyền xem nhà cung cấp và lập phiếu. Khi lưu phiếu, server chốt tên hiện có, không tin tên do trình duyệt gửi cùng UUID. Dùng tên nhập tay không suy đoán liên kết.
- Lịch sử đọc tối đa 20 phiếu đã hoàn thành mỗi trang bằng ID nhà cung cấp, theo quyền xem phiếu (phiếu của mình/được giao hoặc quyền xem của người khác). Bấm mã phiếu xem chi tiết lưu khi hoàn thành. Phiếu cũ giữ tên ban đầu sau khi đổi tên nhà cung cấp. Phiếu tạm, phiếu chưa gắn ID, trả hàng chưa có nguồn không bị coi là giao dịch.
- Không tự sửa phiếu hoặc liên kết dữ liệu cũ, không mở công nợ, không xuất tab lịch sử khi chưa chốt phạm vi.

## Chặng 43 — Cột và tệp danh bạ

- Migration 025 tách cấu hình theo tài khoản; lưu cột và thứ tự, có khôi phục mặc định. Chỉ bật 11 cột có dữ liệu hiện tại; Staff chỉ dùng các cột cơ bản. Chưa bật 7 cột thiếu nguồn hoặc quyết định (khu vực, phường/xã, người tạo NCC, trạng thái, tổng mua, tổng mua trừ trả và nợ).
- Admin chọn dòng hoặc cả trang; giữ lựa chọn qua trang và cỡ trang, bỏ khi đổi tìm/lọc; tối đa 5.000 dòng chọn. Xuất đúng ID đã chọn; không chọn thì lấy toàn bộ tập lọc, không cắt theo trang, tối đa 50.000 dòng. Backend xác thực quyền và phạm vi; không xuất file rỗng hoặc lặng lẽ bỏ ID không còn tồn tại.
- Excel ghi mã/số điện thoại/định danh dạng văn bản. CSV giữ nguyên ký tự và vô hiệu hóa chuỗi có thể bị hiểu là công thức. Dùng Excel (.xlsx) nếu cần giữ số 0 đầu khi mở trực tiếp bằng Excel, vì Excel có thể tự đổi kiểu cột CSV. Nhật ký xuất chỉ có phạm vi, định dạng, cột và số dòng.
- Không bật import, xóa, đổi trạng thái hoặc thao tác tài chính. Không deploy, không chạy migration trên dữ liệu thật và chưa nghiệm thu chủ shop.

## Kiểm chứng

- Ca trình duyệt trên API và PostgreSQL thật nhưng dữ liệu thử: đi từ Nhập hàng → tạo NCC → giữ nháp → hoàn thành phiếu → đổi tên NCC → mở phiếu từ lịch sử → tải CSV theo lựa chọn. Có ca riêng kiểm tạo/sửa danh bạ.
- Các bộ hồi quy kiểm phân quyền, lưu cột giữa nhiều tài khoản, chọn qua trang/đổi bộ lọc, XLSX/CSV, số 0 đầu, chống công thức và từ chối tập vượt 50.000 dòng.

Kết quả local: 33/33 ca UI, 29/29 ca tích hợp và đơn vị, 2/2 ca trình duyệt với API/PostgreSQL thực trên môi trường thử riêng.
