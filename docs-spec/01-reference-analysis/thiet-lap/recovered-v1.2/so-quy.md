# Thiết lập → Sổ quỹ — phục hồi tham chiếu

**Trạng thái:** REFERENCE ONLY; APPROVAL RECORDED; ORIGINAL DECISION TEXT MISSING.

**Nguồn:** nhóm ảnh do chủ dự án gửi trong cuộc trò chuyện; xác nhận **68 đề xuất**; điều kiện nguyên văn: “Các ảnh và chức năng còn thiếu để Pending.” Không có văn bản từng đề xuất, không coi các công tắc trong ảnh là thiết lập của Mya.

## 1. OBSERVED — giao diện tham chiếu

- Ảnh 1: Quản lý tài khoản thu chi; hai tab Tài khoản ngân hàng và Ví điện tử, có số đếm và trạng thái rỗng. Bảng ngân hàng: số tài khoản, ngân hàng, chủ tài khoản, phạm vi áp dụng, ghi chú, thao tác.
- Ảnh 2–3: thêm tài khoản ngân hàng gồm số tài khoản, ngân hàng, chủ tài khoản, ghi chú; tab phạm vi toàn hệ thống/chi nhánh, Hủy/Lưu.
- Ảnh 4: bảng ví điện tử gồm số tài khoản, ví, chủ tài khoản, ghi chú, thao tác. Ảnh 5–6: thêm ví với số ví hoặc số tài khoản, nhà cung cấp ví, chủ tài khoản, ghi chú; phạm vi toàn hệ thống/chi nhánh.

## 2. CONFIRMED — quy tắc đã có nguồn độc lập

- Chỉ một chi nhánh; không cần lựa chọn chi nhánh. Không tích hợp thanh toán bên ngoài từ màn Thiết lập Thanh toán đã loại.
- SFB-03: một sự kiện tiền thực duy nhất, allocation riêng; không suy số dư thật từ số tài khoản hoặc tự coi thông tin tài khoản là kết nối ngân hàng.

## 3. PENDING / SOURCE MISSING — điểm cần đối chiếu

Các điểm dưới đây là phạm vi chưa thể xác minh trong nguồn phục hồi, không khẳng định trùng với mã Pending gốc; trạng thái Pending cũ vẫn giữ.

- Danh sách ngân hàng/ví; quy tắc kiểm tra trùng, sửa/ngừng/xóa tài khoản có giao dịch, số dư đầu kỳ, tài khoản mặc định; ảnh có dữ liệu và thao tác chưa thấy.
- Nguyên văn 68 đề xuất.

## 4. Liên kết baseline hiện hành

- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md)
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md)
- [SCR-CASH-001.md](../../../02-screen-specs/so-quy/SCR-CASH-001.md)
- [cashbook-rules.md](../../../04-business-rules/cashbook-rules.md)

**Không có AC/TC mới, không xác nhận triển khai.** Khi có bản gốc, nhập nội dung nguyên vẹn, đối chiếu từng quyết định và trạng thái, cập nhật chỉ mục ưu tiên, giữ lại tài liệu này như bằng chứng quan sát.

> **Cập nhật v1.7:** Đây là snapshot lịch sử. Nguyên văn đã được phục hồi tại [SCR-SETTINGS-CASH-001](../../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) và [TXT nguồn](../recovered-v1.7/so-quy-source.txt). Các Pending áp dụng theo nguồn mới; không dùng trạng thái SOURCE MISSING cũ.
