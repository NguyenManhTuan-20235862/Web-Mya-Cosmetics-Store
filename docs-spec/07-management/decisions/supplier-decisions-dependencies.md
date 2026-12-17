# Quyết định và phụ thuộc – Nhà cung cấp

**Trạng thái:** Functional Baseline v1.0 giới hạn (phần lịch sử D01–35) · 2026-12-02. `D01–D35` tương ứng câu hỏi được người dùng đồng ý trong chat gốc. Đồng ý với “Pending” nghĩa là giữ Pending, không phải chốt nghiệp vụ.

| ID | Quyết định đã xác nhận / giới hạn |
|---|---|
| D01 | Menu Mua hàng chỉ có 3 mục; đề mục không click. |
| D02 | Mới tạo trước. |
| D03–D04 | Checkbox phục vụ xuất file; có chọn thì xuất đã chọn, không chọn thì xuất toàn bộ kết quả lọc. |
| D05 | Đổi tìm kiếm, lọc **hoặc trang** đều xóa selection. Đã được D37 thay thế phần đổi trang; giữ lịch sử. |
| D06–D07 | Chỉ một inline detail mở; phân trang 20, tùy chọn 10/20/50/100. |
| D08–D09 | Quick search mã/tên/điện thoại; nâng cao thêm ghi chú và nút Tìm kiếm. |
| D10 | Thời gian lọc theo **ngày tạo NCC**. Ảnh 3 đặt Thời gian trong khối Tổng mua, có thể là kỳ mua. Đã được D36 thay thế; giữ lịch sử. |
| D11–D12 | Tổng mua gộp không trừ trả; Nợ hiện tại áp vào Nợ cần trả hiện tại. Công thức logic được D59–61 bổ sung; nguồn và nhánh nợ âm còn mở. |
| D13–D14 | Chọn một nhóm; trạng thái Tất cả/Đang hoạt động/Ngừng hoạt động. D51 bổ sung tối đa một nhóm. |
| D15–D16 | Cột lưu theo tài khoản; có khôi phục mặc định. |
| D17 | Bánh răng/dấu hỏi Pending. |
| D18 | Import NCC trong phạm vi; D54–57 chốt contract cơ sở, mẫu/mapping còn mở. |
| D19 | Xuất Excel và CSV. |
| D20–D21 | Chỉ tên NCC bắt buộc; mã tự sinh. |
| D22 | Validate cơ bản email, điện thoại, mã số thuế khi có nhập; không xóa số 0 đầu, không ép định dạng điện thoại cố định, không tự áp quy định pháp lý chưa có nguồn. |
| D23–D24 | Chọn Tỉnh/Thành trước Phường/Xã; tạo và sửa dùng cùng layout/trường. |
| D25 | `Tạo mới` nhóm mở popup; D49–51 bổ sung nghiệp vụ nhóm. |
| D26–D29 | Ba tab; mã phiếu mở chi tiết tương ứng; lọc loại giao dịch; link hóa đơn mở form sửa và focus phần hóa đơn. |
| D30–D35 | Lịch sử: xóa, ngừng/kích hoạt, thanh toán, điều chỉnh, chiết khấu và xuất công nợ hoãn tại v0.2; D38–48 chốt ba nghiệp vụ tài chính, D58 giữ xóa/trạng thái Pending, D35 xuất công nợ Pending. |


## Quyết định D36–62 (đã xác nhận)

| ID | Quyết định |
|---|---|
| D36 | Thời gian theo kỳ mua thay ngày tạo NCC (thay D10); nợ hiện tại độc lập kỳ. |
| D37 | Giữ selection qua trang; đổi tìm/lọc xóa (thay một phần D05). |
| D38 | Thanh toán một phần hoặc toàn bộ. |
| D39 | Phương thức tiền mặt/chuyển khoản. |
| D40 | Không cho thanh toán vượt nợ. |
| D41 | Chứng từ thanh toán và phiếu chi Sổ quỹ liên kết, không ghi hai lần. |
| D42 | Điều chỉnh tăng/giảm, bắt buộc lý do. |
| D43 | Chiết khấu thanh toán giảm nợ, không phát sinh dòng tiền. |
| D44 | Lịch sử ghi bằng chứng từ, không sửa số dư/lịch sử trực tiếp. |
| D45 | Nợ âm có thể phát sinh trong tương lai do ứng trước/NCC hoàn tiền; chi tiết Pending. |
| D46 | Chứng từ, nợ, Sổ quỹ liên quan thành công/thất bại cùng nhau. |
| D47 | Popup xác nhận trước nghiệp vụ tài chính. |
| D48 | Sáu lựa chọn: Tất cả, Nhập hàng, Trả hàng nhập, Thanh toán, Điều chỉnh, Chiết khấu thanh toán. |
| D49 | Nhóm NCC phẳng, không cha/con. |
| D50 | Tên nhóm bắt buộc không trùng; ghi chú tùy chọn. |
| D51 | Mỗi NCC tối đa một nhóm. |
| D52 | Mã NCC không sửa sau tạo. |
| D53 | Sửa thông tin không ảnh hưởng chứng từ/lịch sử/nợ đã phát sinh. |
| D54 | Import XLSX, có tải file mẫu. |
| D55 | Import chỉ tạo mới, không ghi đè. |
| D56 | Validate toàn bộ, lỗi từng dòng, chưa nhập nếu có lỗi. |
| D57 | Không nhập công nợ trực tiếp qua file NCC. |
| D58 | Xóa và ngừng hoạt động tiếp tục Pending. |
| D59 | Tổng mua = tổng giá trị phải trả phiếu nhập đã hoàn thành trong kỳ trước thanh toán/trả. |
| D60 | Tổng mua trừ trả hàng = Tổng mua − giá trị phiếu trả đã hoàn thành trong cùng kỳ. |
| D61 | Nợ hiện tại = tổng biến động có dấu từ chứng từ hợp lệ đến thời điểm xem. |
| D62 | Hàng tổng đầu bảng trên toàn NCC phù hợp bộ lọc, không chỉ trang. |

62 câu đã được xác nhận, không đồng nghĩa 62 tính năng đã hoàn tất. D17, D30–31, D35, D45 chi tiết và D58 giữ Pending; mẫu file, nguồn và kỹ thuật còn mở. Xem [Dependency Register](../dependency-register.md).
