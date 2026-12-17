# Kết quả phục hồi 3 trang Thiết lập — v1.7

**Consolidation Candidate — 06/12/2026; chưa Final Functional Baseline.**

Ba TXT nguồn do chủ dự án cung cấp; xác nhận toàn bộ 184 đề xuất, giữ 18 mục Pending. Trích nguyên văn từng câu và mã Pending, lưu byte gốc, kiểm số thứ tự liên tục.

| Trang | Nguyên văn | Pending | Nguồn | Spec |
|---|---:|---:|---|---|
| Sổ quỹ | 68 | 8 | [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.7/so-quy-source.txt) | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) |
| Giao hàng | 52 | 6 | [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.7/giao-hang-source.txt) | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) |
| Thông tin cửa hàng | 64 | 4 | [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.7/thong-tin-cua-hang-source.txt) | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) |
| Tổng | 184 | 18 | | |

## Độ phủ

- 615/765 nguyên văn trong nhóm cần phục hồi; 90 tóm lược; 60 chưa có từng câu. Toàn Thiết lập: 805/955 có văn bản chi tiết; 11/13 trang.
- Còn 60 Quản lý tiền tệ và 90 Quản lý người dùng thiếu nguyên văn; không cần xác nhận lại.
- Mã SCR mới cho ba màn là mã quản lý tài liệu đề xuất; sáu mã FT-SET-STORE lấy từ TXT.
- Giữ nguyên mọi Pending, G01–G10 và trạng thái Draft RET-002. 18 mục mới chưa triage chi tiết.

## Đối chiếu liên module

- [Sổ quỹ](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md): Câu 06 và 57: không có ví điện tử mới; tổng quỹ = tiền mặt + số dư theo sổ của các tài khoản ngân hàng, gồm tài khoản ngừng hoạt động nếu còn dữ liệu. Quy tắc mapping thẻ và dữ liệu lịch sử P08 vẫn Pending; không tự xóa hoặc chuyển lịch sử. Câu 49: bắt buộc chọn tài khoản khi xác nhận thu/chi chuyển khoản mới. Câu 01/51 không mở rộng quyền cho Admin bổ sung khi gate owner/Admin chưa giải quyết.
- [Giao hàng](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md): Câu 05: luôn bật giao hàng; câu 10–19: mặc định Bán giao hàng tắt, chỉ tác động giao dịch mới. Câu 28–39: xác nhận thực nhận, hoàn tồn theo SKU đã xuất đủ điều kiện, không tự thu COD/hoàn tiền. Mốc xuất kho SFB và state machine Vận đơn vẫn áp dụng; PENDING-01–06 và G01/G04/G05 không đóng.
- [Thông tin cửa hàng](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md): Câu 47–56: một nguồn thông tin cửa hàng; không hồi tố người gửi vận đơn, không tự đồng bộ storefront. PENDING-03/04 về cách hiện logo và thông tin cửa hàng khi in lại giữ nguyên; quy tắc Mẫu in về dữ liệu chứng từ lịch sử không tự giải quyết snapshot nhận diện cửa hàng. Câu 05 địa chỉ truy cập chỉ đọc, không đổi tên miền.
- Kiểm tra SCR-CASH-001 và invoice-create-rules: đã loại ví điện tử mới, không cần thay đổi baseline cũ tại điểm này.

[Truy vết](../../09-archive/previous-versions/settings-decision-trace-v1.7.md) · [Pending](../../09-archive/previous-versions/pending-settings-register-v1.7.md) · [Catalog](../../09-archive/previous-versions/System_Traceability_Catalog_v1.7.md).

Chưa kiểm thử ứng dụng, chưa ánh xạ AC/TC từng câu, không sửa code hoặc thư mục ổ D.

## Kiểm tra gói

- 360 file nguồn; 374 file đầu ra; thêm 14, cập nhật 12, xóa 0. 42 Screen Spec Markdown.
- 3623 lượt liên kết Markdown tương đối, 0 đích thiếu (không kiểm anchor/URL ngoài).
- Kiểm tra CRC ZIP sau đóng gói; các file TXT nguyên byte và đặc tả màn hình cũ giữ nguyên.
