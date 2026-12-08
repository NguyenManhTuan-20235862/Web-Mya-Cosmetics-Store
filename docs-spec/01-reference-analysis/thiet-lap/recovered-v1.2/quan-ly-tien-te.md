# Thiết lập → Quản lý tiền tệ — phục hồi tham chiếu

> **Lịch sử:** thay bằng [SCR-SETTINGS-CURRENCY-001](../../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) v1.8 có đủ văn bản từng câu. Không dùng bản phục hồi này thay spec hiện hành.

**Trạng thái:** REFERENCE ONLY; APPROVAL RECORDED; ORIGINAL DECISION TEXT MISSING.

**Nguồn:** nhóm ảnh do chủ dự án gửi trong cuộc trò chuyện; xác nhận **60 đề xuất**; điều kiện nguyên văn: “Các ảnh và chức năng còn thiếu để Pending.” Không có văn bản từng đề xuất, không coi các công tắc trong ảnh là thiết lập của Mya.

## 1. OBSERVED — giao diện tham chiếu

- Ảnh 1: Tiền mặc định, Ngoại tệ & tỷ giá, nút Thêm ngoại tệ; định dạng thập phân tối đa cho giá; bảng lịch sử thời gian/người cập nhật/tiền tệ/tỷ giá.
- Ảnh 2–3: danh sách tiền tệ tham chiếu VND/USD/EUR/GBP/JPY/THB/CAD/AUD; dropdown có tìm kiếm và thanh cuộn, không thấy toàn bộ danh mục.
- Ảnh 4: dòng ngoại tệ với chọn tiền, tỷ giá, công tắc và icon xóa.
- Ảnh 5: tooltip áp dụng định dạng cho giá bán, giá nhập, giá nhập cuối, giá vốn, đơn giá, giá nhập lại, giá trả lại, giảm giá trả lại, giá nhận/chuyển...

## 2. CONFIRMED — quy tắc đã có nguồn độc lập

- SFB-07: precision/làm tròn/đơn vị quy đổi dùng hợp đồng chung và dữ liệu lịch sử không hồi tố; độ chính xác kỹ thuật chưa chốt.
- Không suy ra hỗ trợ ngoại tệ thực tế từ danh sách tham chiếu; không đưa tỷ giá giả vào giao dịch.

## 3. PENDING / SOURCE MISSING — điểm cần đối chiếu

Các điểm dưới đây là phạm vi chưa thể xác minh trong nguồn phục hồi, không khẳng định trùng với mã Pending gốc; trạng thái Pending cũ vẫn giữ.

- Tiền mặc định cuối cùng, phạm vi ngoại tệ/tỷ giá, phương pháp cập nhật và snapshot, precision nội bộ/hiển thị, làm tròn tại điểm ghi nhận, migrate dữ liệu; cần nguồn nguyên văn.
- Nguyên văn 60 đề xuất.

## 4. Liên kết baseline hiện hành

- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md)
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md)
- [pricing-rules.md](../../../04-business-rules/pricing-rules.md)
- [inventory-rules.md](../../../04-business-rules/inventory-rules.md)
- [cashbook-rules.md](../../../04-business-rules/cashbook-rules.md)

**Không có AC/TC mới, không xác nhận triển khai.** Khi có bản gốc, nhập nội dung nguyên vẹn, đối chiếu từng quyết định và trạng thái, cập nhật chỉ mục ưu tiên, giữ lại tài liệu này như bằng chứng quan sát.
