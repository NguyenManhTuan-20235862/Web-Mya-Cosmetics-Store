# FT-IC-019 — Lập và cân bằng phiếu kiểm kho

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Functional Baseline v1.0. Mã FT-IC-002 trong ZIP dựng lại được chuyển thành FT-IC-019 vì FT-IC-002 đã được cấp cho Tìm kiếm phiếu trong danh mục gốc.

Nguồn chính: [SCR-IC-002](../../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md); [BR-IC](../../../04-business-rules/stocktake-rules.md). Tìm/chọn SKU, lọc nhóm, thêm mới qua Product, nhập thực tế, tab kiểm đếm, nhập XLSX theo BR-IC-069–073, lưu tạm và hoàn thành theo BR-IC-075–080. Giá gợi ý là giá bán; giá trị lệch dùng giá vốn Inventory hợp lệ theo BR-IC-066–068. Cấm hủy BALANCED. Khách đặt, icon, mẫu XLSX thực tế, RBAC, định giá tồn âm và các phụ thuộc nguồn chưa đóng; không triển khai hành vi pending.
