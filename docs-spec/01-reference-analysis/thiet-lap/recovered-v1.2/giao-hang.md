# Thiết lập → Giao hàng — phục hồi tham chiếu

**Trạng thái:** REFERENCE ONLY; APPROVAL RECORDED; ORIGINAL DECISION TEXT MISSING.

**Nguồn:** nhóm ảnh do chủ dự án gửi trong cuộc trò chuyện; xác nhận **52 đề xuất**; điều kiện nguyên văn: “Các ảnh và chức năng còn thiếu để Pending.” Không có văn bản từng đề xuất, không coi các công tắc trong ảnh là thiết lập của Mya.

## 1. OBSERVED — giao diện tham chiếu

- Ảnh 1: Quản lý giao hàng bật, nút Xem chi tiết thiết lập tính năng.
- Ảnh 2: popup mặc định chọn Bán giao hàng khi tạo hóa đơn/phiếu đặt; kích hoạt Cổng vận chuyển KiotViet với tên gửi/SĐT OTP/email; thanh toán đối soát, xuất HĐĐT và không tự động cập nhật dữ liệu khi Đơn chuyển hoàn.
- Ảnh 3: tooltip ghi khi bật tùy chọn chuyển hoàn chỉ cập nhật sau xác nhận nhận bưu kiện, khi tắt cập nhật ngay trạng thái Đã chuyển hoàn.

## 2. CONFIRMED — quy tắc đã có nguồn độc lập

- Không đối tác giao hàng, không hình thức kết nối, không trang Dòng tiền, không sao chép cổng vận chuyển KiotViet.
- SFB-04/CM-05: COD thực nhận thủ công, trạng thái giao không tự ghi tiền; nhập hoàn chỉ phần thực nhận đủ điều kiện đã xuất, không trùng trả hàng.
- Không dùng tooltip để thay mốc hoàn kho đã chốt.

## 3. PENDING / SOURCE MISSING — điểm cần đối chiếu

Các điểm dưới đây là phạm vi chưa thể xác minh trong nguồn phục hồi, không khẳng định trùng với mã Pending gốc; trạng thái Pending cũ vẫn giữ.

- Xác định các lựa chọn thực sự được bật, hành vi tắt giao hàng khi có đơn mở, xử lý chuyển hoàn ngoại lệ, phí/COD từng trường hợp; giữ Pending.
- Nguyên văn 52 đề xuất.

## 4. Liên kết baseline hiện hành

- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md)
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md)
- [delivery-rules.md](../../../04-business-rules/delivery-rules.md)
- [shipment-rules.md](../../../04-business-rules/shipment-rules.md)
- [invoice-create-rules.md](../../../04-business-rules/invoice-create-rules.md)

**Không có AC/TC mới, không xác nhận triển khai.** Khi có bản gốc, nhập nội dung nguyên vẹn, đối chiếu từng quyết định và trạng thái, cập nhật chỉ mục ưu tiên, giữ lại tài liệu này như bằng chứng quan sát.

> **Cập nhật v1.7:** Đây là snapshot lịch sử. Nguyên văn đã được phục hồi tại [SCR-SETTINGS-DELIVERY-001](../../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) và [TXT nguồn](../recovered-v1.7/giao-hang-source.txt). Các Pending áp dụng theo nguồn mới; không dùng trạng thái SOURCE MISSING cũ.
