# Acceptance Criteria / Test Cases Nhà cung cấp v1.0

Các ca là đặc tả, chưa chạy. ID 01–22 từ v0.2 được giữ, sửa D36/D37. Với ca có nguồn module chưa chốt, chưa nghiệm thu end-to-end.

| AC/TC | Điều kiện và kết quả mong đợi |
|---|---|
| SUP-AC01 / TC01 | Menu chỉ 3 mục; đề mục không click/không vào tab order như link. |
| SUP-AC02 / TC02 | Quick và advanced trả đúng trường; ghi chú chỉ qua advanced; empty/error rõ. |
| SUP-AC03 / TC03 | Kỳ mua D36: giao dịch trong kỳ tính vào tổng mua; nợ hiện tại không bị lọc theo kỳ. |
| SUP-AC04 / TC04 | Lọc Tổng mua gộp và Nợ hiện tại theo D59–61; tích hợp nguồn còn **blocked**. |
| SUP-AC05 / TC05 | Đổi lọc/tìm bỏ selection, chuyển trang giữ các ID đã chọn và tổng đếm. |
| SUP-AC06 / TC06 | 18 cột gồm 6 mặc định; lưu riêng 2 tài khoản, reset về mặc định, cột nhạy cảm theo quyền. |
| SUP-AC07 / TC07 | Selected export đúng ID; không chọn export đúng tập lọc; Excel/CSV giữ leading zero, CSV không chạy formula. |
| SUP-AC08 / TC08 | Chỉ một inline mở; ba tab đúng nhãn; lỗi mỗi tab không phá danh sách. |
| SUP-AC09 / TC09 | Mã phiếu mở đúng loại chi tiết; link hóa đơn focus đúng phần modal sửa. |
| SUP-AC10 / TC10 | Người thiếu quyền không xem/xuất trường nhạy cảm hoặc gọi action tài chính. |
| SUP-AC11 / TC11 | Bàn phím mở/đóng detail, chuyển tab, focus, nhãn đọc màn hình; kiểm desktop và viewport nhỏ được hỗ trợ. |
| SUP-AC12 / TC12 | Request chậm/lỗi và dữ liệu thay đổi đồng thời không tạo selection/export sai. |
| SUP-AC13 / TC13 | Chỉ tên bắt buộc; các trường còn lại để trống vẫn lưu được nếu server chấp nhận. |
| SUP-AC14 / TC14 | Mã không nhập tay ở tạo, được cấp sau lưu; va chạm mã không tạo bản ghi sai. |
| SUP-AC15 / TC15 | Tạo và sửa cùng trường/layout; sửa không xóa trường bị ẩn do quyền. |
| SUP-AC16 / TC16 | Giá trị `000000102`/số có zero đầu đi qua form và lưu không mất ký tự; không ép định dạng điện thoại cố định. |
| SUP-AC17 / TC17 | Email/phone/tax lỗi cơ bản hiển thị tại trường; không tự áp độ dài pháp lý CCCD/tax chưa chốt. |
| SUP-AC18 / TC18 | Đổi Tỉnh/Thành xóa Phường/Xã không hợp lệ; keyboard và nhãn điều khiển hoạt động. |
| SUP-AC19 / TC19 | Từ Nhập hàng tạo NCC rồi chọn đúng NCC, dữ liệu phiếu giữ nguyên; lỗi gắn NCC báo rõ. |
| SUP-AC20 / TC20 | Link hóa đơn mở edit/focus đúng nhóm; Bỏ qua sau sửa cảnh báo mất dữ liệu. |
| SUP-AC21 / TC21 | Lỗi server/retry không tạo trùng; giữ dữ liệu form và focus lỗi; kiểm viewport desktop/nhỏ được hỗ trợ. |
| SUP-AC22 / TC22 | Không quyền tạo/sửa hoặc xem trường nhạy cảm bị chặn cả UI/API. |

## Bổ sung D38–62

| AC/TC | Given/When → Then | Trạng thái |
|---|---|---|
| SUP-AC23 / TC23 | Thanh toán 30/100 triệu, nợ còn 70; đúng một chứng từ giảm nợ và một phiếu chi liên kết. | Blocked tích hợp Sổ quỹ/RBAC |
| SUP-AC24 / TC24 | Thanh toán đủ 100/100 triệu, nợ còn 0; phương thức cash/bank ghi đúng. | Blocked tích hợp |
| SUP-AC25 / TC25 | Nợ 100, nhập 101 hoặc 0/âm: không ghi chứng từ. | Logic đã chốt; chưa chạy |
| SUP-AC26 / TC26 | Số dư thay đổi trước commit khiến số tiền vượt nợ: không ghi sai; yêu cầu preview mới. | Đề xuất an toàn; kỹ thuật Pending |
| SUP-AC27 / TC27 | Chứng từ/phiếu chi bị lỗi: không ghi nửa giao dịch; gửi lại không nhân đôi. | Blocked transaction/Sổ quỹ |
| SUP-AC28 / TC28 | Điều chỉnh +5 và -3 tạo 2 chứng từ, số dư tăng 2; không dòng tiền. | Blocked nguồn ledger/RBAC |
| SUP-AC29 / TC29 | Điều chỉnh không lý do: chặn; giảm vượt nợ không bật khi chưa chốt. | Nhánh vượt Pending |
| SUP-AC30 / TC30 | Chiết khấu 1 triệu hợp lệ giảm nợ 1 triệu, không dòng tiền và không sửa giá vốn/phiếu cũ. | Blocked cap/RBAC/ledger |
| SUP-AC31 / TC31 | Bỏ qua popup tài chính: không tạo chứng từ; xác nhận mới được ghi. | Logic đã chốt; chưa chạy |
| SUP-AC32 / TC32 | Dropdown sáu lựa chọn lọc đúng loại; số dư lịch sử không tính lại chỉ từ tập lọc. | Nguồn ledger Pending |
| SUP-AC33 / TC33 | Tạo nhóm tên hợp lệ, không cha/con; tên trùng/rỗng bị chặn; ghi chú có thể trống. | Normalization tên Pending |
| SUP-AC34 / TC34 | NCC gán tối đa một nhóm, thay nhóm không làm mất lịch sử. | Logic đã chốt; chưa chạy |
| SUP-AC35 / TC35 | Sửa mã NCC bị chặn ở API/UI; sửa tên không ghi đè chứng từ/nợ cũ. | Snapshot nguồn Pending |
| SUP-AC36 / TC36 | Import XLSX hợp lệ chỉ tạo mới; có tải mẫu, không import nợ. | Mẫu, identity và mapping Pending |
| SUP-AC37 / TC37 | File nhiều dòng có lỗi: báo dòng/trường; không nhập bất kỳ dòng nào. | Logic đã chốt; chưa chạy |
| SUP-AC38 / TC38 | Import đụng NCC hiện có hoặc chứa cột công nợ: không ghi đè hay ghi nợ. | Quy tắc nhận diện/cột lạ Pending |
| SUP-AC39 / TC39 | Nhập hoàn thành 100, trả hoàn thành 20 trong kỳ: tổng 100/ròng 80; phiếu tạm và thanh toán không giảm tổng mua. | Blocked nguồn phiếu |
| SUP-AC40 / TC40 | Đổi kỳ mua: tổng mua đổi, nợ đến thời điểm xem vẫn không đổi. | Blocked nguồn phiếu/ledger |
| SUP-AC41 / TC41 | Hàng tổng toàn tập lọc nhiều trang; selection không làm đổi tổng. | Logic đã chốt; nguồn số liệu Pending |
| SUP-AC42 / TC42 | Nợ âm do nghiệp vụ tương lai/hủy/xóa/ngừng: không bật nhánh chưa có contract; không sửa số dư trực tiếp. | Deferred/Pending |
