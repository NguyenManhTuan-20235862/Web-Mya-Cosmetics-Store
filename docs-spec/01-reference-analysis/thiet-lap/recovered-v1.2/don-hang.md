> **Cập nhật v1.6 (06/12/2026):** đã có nguồn TXT đầy đủ, 85/85 câu nguyên văn và 9 Pending. Xem [đặc tả chính thức giới hạn](../../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md). Các tuyên bố thiếu nguồn bên dưới là lịch sử v1.2.

# Thiết lập → Đơn hàng — phục hồi tham chiếu

**Trạng thái:** REFERENCE ONLY; APPROVAL RECORDED; ORIGINAL DECISION TEXT MISSING.

**Nguồn:** nhóm ảnh do chủ dự án gửi trong cuộc trò chuyện; xác nhận **85 đề xuất**; điều kiện nguyên văn: “Các ảnh và chức năng còn thiếu để Pending.” Không có văn bản từng đề xuất, không coi các công tắc trong ảnh là thiết lập của Mya.

## 1. OBSERVED — giao diện tham chiếu

- Ảnh 1: Đặt hàng bật; Cho phép đặt hàng khi hết tồn kho chưa chọn; Cho phép bán/chuyển hàng đã đặt trước và chuyển đơn sang chi nhánh khác được chọn trong ảnh.
- Ảnh 1–2: công tắc giao dịch hết tồn, in báo giá, xác nhận trước hoàn thành, tự động hoàn thành khi quét QR, giới hạn thời gian trả; khóa thay đổi thời gian giao dịch có danh sách checkbox từng chứng từ; chặn sửa/hủy HĐĐT, kết ca, quản lý thu khác.
- Ảnh 2: mã giao dịch tăng dần, ví dụ HD000001 → HD000002 → HD000003.
- Ảnh 3: màn Quản lý thu khác và popup giải thích thu hộ bên thứ ba không tính doanh thu báo cáo; ảnh 4: form mã, tên loại thu, giá trị VND/%; tùy chọn tự áp dụng khi bán, hoàn lại khi trả hàng; ảnh 5 phạm vi toàn hệ thống/chi nhánh.
- Ảnh 6–7: form chỉnh quy tắc sinh mã, danh sách tăng dần, theo thời gian, ngẫu nhiên.

## 2. CONFIRMED — quy tắc đã có nguồn độc lập

- SFB-01: đặt hàng không giữ/trừ tồn, được đặt vượt tồn; cấm bán/xuất vượt tồn trong MVP. Không thay chính sách theo trạng thái toggle trong ảnh.
- Một chi nhánh; không Kênh bán, không tích hợp đối tác giao hàng. Không phục hồi Thanh toán tích hợp/Thuế & Kế toán từ ảnh.
- Khoản thu hộ không được tính chung vào doanh thu tiền hàng theo quy tắc hiện hành; cách xử lý chi tiết cần đối chiếu nguồn.

## 3. PENDING / SOURCE MISSING — điểm cần đối chiếu

Các điểm dưới đây là phạm vi chưa thể xác minh trong nguồn phục hồi, không khẳng định trùng với mã Pending gốc; trạng thái Pending cũ vẫn giữ.

- Giới hạn trả hàng và ngoại lệ; quyền thay đổi thời gian, cutoff, khóa sổ; quy tắc thu khác và cách ghi nhận/hoàn phí; định dạng mã theo thời gian/ngẫu nhiên; hành vi bật/tắt chưa có nguyên văn; không mở các chức năng Pending.
- Nguyên văn 85 đề xuất.

## 4. Liên kết baseline hiện hành

- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md)
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md)
- [booking-rules.md](../../../04-business-rules/booking-rules.md)
- [invoice-create-rules.md](../../../04-business-rules/invoice-create-rules.md)
- [sales-return-rules.md](../../../04-business-rules/sales-return-rules.md)
- [revenue-rules.md](../../../04-business-rules/revenue-rules.md)

**Không có AC/TC mới, không xác nhận triển khai.** Khi có bản gốc, nhập nội dung nguyên vẹn, đối chiếu từng quyết định và trạng thái, cập nhật chỉ mục ưu tiên, giữ lại tài liệu này như bằng chứng quan sát.
